import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import worker from './keep-alive.ts'
import { sendReminders } from './reminders.ts'

afterEach(() => { vi.unstubAllGlobals() })

const b64url = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString('base64url')
const fromB64url = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'))

// Throwaway VAPID keys in the usual web-push format, made at run time and never stored.
async function vapidKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const publicKey = b64url(await crypto.subtle.exportKey('raw', pair.publicKey))
  const { d } = await crypto.subtle.exportKey('jwk', pair.privateKey)
  return { publicKey, privateKey: d!, verifyKey: pair.publicKey }
}

const SECRET = 'test-secret-key'
async function testEnv() {
  const keys = await vapidKeys()
  return {
    keys,
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
      SUPABASE_SECRET_KEY: SECRET,
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      VAPID_SUBJECT: 'mailto:grimrank@example.com',
    },
  }
}

// A fetch mock: due_reminders answers `due`, each endpoint answers its status, everything else 204.
function mockFetch(due: string[], statuses: Record<string, number>) {
  const fn = vi.fn(async (...args: unknown[]) => {
    const req = new Request(...(args as [RequestInfo, RequestInit?]))
    if (req.url.endsWith('/rest/v1/rpc/due_reminders')) return Response.json(due)
    if (req.url.endsWith('/rest/v1/rpc/keep_alive')) return new Response('1')
    if (req.url in statuses) return new Response(null, { status: statuses[req.url] })
    return new Response(null, { status: 204 })
  })
  vi.stubGlobal('fetch', fn)
  return async () => Promise.all(fn.mock.calls.map(async (args) => {
    const req = new Request(...(args as [RequestInfo, RequestInit?]))
    return { url: req.url, method: req.method, headers: req.headers, body: await req.text() }
  }))
}

const OK = 'https://push.example.com/send/ok'
const OK2 = 'https://updates.push.example.net/wpush/v2/ok2'
const GONE = 'https://push.example.com/send/gone'
const MISSING = 'https://push.example.com/send/missing'
const BROKEN = 'https://push.example.com/send/broken'

test('send reminders pushes each due endpoint with a signed vapid header and drops gone ones', async () => {
  const { env, keys } = await testEnv()
  const now = new Date()
  const calls = mockFetch([OK, OK2, GONE, MISSING], { [OK]: 201, [OK2]: 201, [GONE]: 410, [MISSING]: 404 })
  await expect(sendReminders(env, now)).resolves.toBeUndefined()
  const sent = await calls()

  const ask = sent[0]
  expect(ask.url).toBe('https://example.supabase.co/rest/v1/rpc/due_reminders')
  expect(ask.method).toBe('POST')
  expect(ask.headers.get('apikey')).toBe(SECRET)
  expect(ask.headers.get('authorization')).toBe(`Bearer ${SECRET}`)
  expect(Date.parse((JSON.parse(ask.body) as { at: string }).at)).toBe(now.getTime())

  for (const target of [OK, OK2, GONE, MISSING]) {
    const pushes = sent.filter((c) => c.url === target)
    expect(pushes, target).toHaveLength(1)
    const [push] = pushes
    expect(push.method).toBe('POST')
    expect(push.body, 'no payload').toBe('')
    expect(push.headers.get('ttl')).toMatch(/^\d+$/)
    const auth = push.headers.get('authorization') ?? ''
    const m = auth.match(/^vapid t=([\w-]+\.[\w-]+\.[\w-]+), k=([\w-]+)$/)
    expect(m, `vapid header: ${auth}`).toBeTruthy()
    const [, jwt, k] = m!
    expect(k).toBe(keys.publicKey)
    const [h, p, s] = jwt.split('.')
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toMatchObject({ alg: 'ES256' })
    const claims = JSON.parse(Buffer.from(p, 'base64url').toString()) as { aud: string; exp: number; sub: string }
    expect(claims.aud).toBe(new URL(target).origin)
    expect(claims.sub).toBe('mailto:grimrank@example.com')
    expect(claims.exp).toBeGreaterThan(Date.now() / 1000)
    expect(claims.exp).toBeLessThanOrEqual(now.getTime() / 1000 + 24 * 3600)
    const valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, keys.verifyKey, fromB64url(s), new TextEncoder().encode(`${h}.${p}`))
    expect(valid, 'ES256 signature verifies with the public key').toBe(true)
  }

  const deletes = sent.filter((c) => c.method === 'DELETE')
  expect(deletes.map((d) => d.url).sort()).toEqual([GONE, MISSING].map((e) => `https://example.supabase.co/rest/v1/push_subscription?endpoint=eq.${encodeURIComponent(e)}`).sort())
  for (const d of deletes) {
    expect(d.headers.get('apikey')).toBe(SECRET)
    expect(d.headers.get('authorization')).toBe(`Bearer ${SECRET}`)
  }

  const failing = mockFetch([BROKEN, OK, OK2], { [BROKEN]: 500, [OK]: 201, [OK2]: 201 })
  await expect(sendReminders(env, new Date())).rejects.toThrow()
  const tried = await failing()
  for (const target of [BROKEN, OK, OK2]) expect(tried.filter((c) => c.url === target), target).toHaveLength(1)
  expect(tried.filter((c) => c.method === 'DELETE'), 'a 500 keeps the row').toHaveLength(0)
})

test('scheduled runs reminders hourly and keep-alive daily', async () => {
  const { env } = await testEnv()
  const ctx = { waitUntil() {} }

  const hourly = mockFetch([], {})
  await worker.scheduled({ cron: '0 * * * *' }, env, ctx)
  const h = await hourly()
  expect(h.map((c) => c.url)).toContain('https://example.supabase.co/rest/v1/rpc/due_reminders')
  expect(h.map((c) => c.url)).not.toContain('https://example.supabase.co/rest/v1/rpc/keep_alive')

  const daily = mockFetch([], {})
  await worker.scheduled({ cron: '0 3 * * *' }, env, ctx)
  const d = await daily()
  expect(d.map((c) => c.url)).toEqual(['https://example.supabase.co/rest/v1/rpc/keep_alive'])

  // wrangler.jsonc allows // and /* */ comments and trailing commas
  const text = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')
  const config = JSON.parse(text) as { triggers?: { crons?: string[] } }
  expect([...(config.triggers?.crons ?? [])].sort()).toEqual(['0 * * * *', '0 3 * * *'])
})
