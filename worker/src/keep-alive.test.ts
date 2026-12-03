import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import worker from './keep-alive.ts'

const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key' }
const run = () => worker.scheduled({}, env, { waitUntil() {} })
const reply = (body: string, status = 200) => vi.fn(async () => new Response(body, { status }))

afterEach(() => { vi.unstubAllGlobals() })

test('scheduled ping posts keep_alive with the key and accepts 1', async () => {
  const fetchMock = reply('1')
  vi.stubGlobal('fetch', fetchMock)
  await expect(run()).resolves.toBeUndefined()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const req = new Request(...(fetchMock.mock.calls[0] as unknown as [RequestInfo, RequestInit?]))
  expect(req.url).toBe('https://example.supabase.co/rest/v1/rpc/keep_alive')
  expect(req.method).toBe('POST')
  expect(req.headers.get('apikey')).toBe('test-publishable-key')
  expect(req.headers.get('authorization')).toBe('Bearer test-publishable-key')
})

test('scheduled ping throws on a bad reply and wrangler config has one daily cron', async () => {
  for (const [body, status] of [['1', 500], ['0', 200], ['', 200]] as const) {
    const fetchMock = reply(body, status)
    vi.stubGlobal('fetch', fetchMock)
    await expect(run()).rejects.toThrow()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  }
  // wrangler.jsonc allows // and /* */ comments and trailing commas
  const text = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')
  const config = JSON.parse(text) as { name: string; main: string; triggers?: { crons?: string[] } }
  expect(config.name).toBe('grimrank')
  expect(config.main).toBe('worker/src/keep-alive.ts')
  expect(config.triggers?.crons).toHaveLength(1)
  expect(config.triggers!.crons![0]).toMatch(/^\d{1,2} \d{1,2} \* \* \*$/)
})
