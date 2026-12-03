import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repo = fileURLToPath(new URL('..', import.meta.url))

// Reads the running local stack's URL and keys at test time; nothing is written to disk.
function localEnv(): Record<string, string> {
  let out = ''
  try { out = execSync('npx supabase status -o env', { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }) } catch { /* stack not running: asserted below */ }
  return Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
}

// Returns psql output, or the error text so a missing object fails on the assertion, not a throw.
function psql(sql: string) {
  try {
    return execSync(`docker exec supabase_db_grimrank psql -U postgres -tAc "${sql}"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch (e) {
    return `error: ${(e as { stderr?: string }).stderr ?? String(e)}`
  }
}

const env = localEnv()
const rest = `${env.API_URL}/rest/v1`
type Headers = Record<string, string>
type User = { h: Headers; id: string }
const json = { 'Content-Type': 'application/json' }
const anon: Headers = { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, ...json }
const service: Headers = { apikey: env.SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SERVICE_ROLE_KEY}`, ...json }

async function signUp(tag: string): Promise<User> {
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const r = await fetch(`${env.API_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: env.ANON_KEY, ...json },
    body: JSON.stringify({ email: `${tag}-${Date.now()}-${randomUUID().slice(0, 8)}@example.com`, password: 'local-test-Pa55word!' }),
  })
  expect(r.status).toBe(200)
  const body = (await r.json()) as { access_token?: string; user?: { id: string } }
  expect(body.access_token).toBeTruthy()
  return { h: { apikey: env.ANON_KEY, Authorization: `Bearer ${body.access_token}`, ...json }, id: body.user!.id }
}

const endpoint = () => `https://push.example.test/${randomUUID()}`
const sub = (o: { endpoint: string; tz: string; remind_hour?: number; owner?: string }) => ({ p256dh: 'BFakeP256dhKey', auth: 'fakeAuthSecret', ...o })

async function insertSub(h: Headers, row: object): Promise<number> {
  return (await fetch(`${rest}/push_subscription`, { method: 'POST', headers: h, body: JSON.stringify(row) })).status
}

async function readSubs(h: Headers): Promise<{ status: number; body: unknown }> {
  const r = await fetch(`${rest}/push_subscription?select=endpoint,owner,tz,remind_hour`, { headers: h })
  return { status: r.status, body: await r.json().catch(() => null) }
}

const byEndpoint = (e: string) => `${rest}/push_subscription?endpoint=eq.${encodeURIComponent(e)}`

// A finished free session with one set, its start moved to `started` (an ISO instant).
async function finishedSession(h: Headers, started: string) {
  const start = await fetch(`${rest}/rpc/start_workout`, { method: 'POST', headers: h, body: JSON.stringify({}) })
  expect(start.status).toBe(200)
  const id = (await start.json()) as string
  const [{ id: exercise }] = (await (await fetch(`${rest}/exercise?select=id&name=eq.Bench%20Press`, { headers: h })).json()) as { id: string }[]
  expect((await fetch(`${rest}/session_exercise`, { method: 'POST', headers: h, body: JSON.stringify([{ session_id: id, exercise_id: exercise, position: 0 }]) })).status).toBe(201)
  expect((await fetch(`${rest}/session_set`, { method: 'POST', headers: h, body: JSON.stringify([{ id: randomUUID(), session_id: id, position: 0, set_number: 1, weight_kg: 50, reps: 5 }]) })).status).toBe(201)
  expect((await fetch(`${rest}/workout_session?id=eq.${id}`, { method: 'PATCH', headers: h, body: JSON.stringify({ ended_at: new Date().toISOString() }) })).ok).toBe(true)
  expect(psql(`update public.workout_session set started_at = '${started}'::timestamptz, ended_at = '${started}'::timestamptz + interval '30 minutes' where id = '${id}'`)).toBe('UPDATE 1')
}

async function due(h: Headers, at: string): Promise<{ status: number; body: unknown }> {
  const r = await fetch(`${rest}/rpc/due_reminders`, { method: 'POST', headers: h, body: JSON.stringify({ at }) })
  return { status: r.status, body: await r.json().catch(() => null) }
}

test('push subscriptions are private to their owner and validate hour and time zone', async () => {
  const a = await signUp('reminder-owner')
  const mine = endpoint()
  expect(await insertSub(a.h, sub({ endpoint: mine, tz: 'Europe/Berlin', remind_hour: 18 }))).toBe(201)
  const read = await readSubs(a.h)
  expect(read.status).toBe(200)
  expect(read.body).toEqual([{ endpoint: mine, owner: a.id, tz: 'Europe/Berlin', remind_hour: 18 }])
  expect((await fetch(byEndpoint(mine), { method: 'PATCH', headers: a.h, body: JSON.stringify({ remind_hour: 7 }) })).ok).toBe(true)
  expect((await readSubs(a.h)).body).toEqual([{ endpoint: mine, owner: a.id, tz: 'Europe/Berlin', remind_hour: 7 }])

  for (const [why, row] of [
    ['remind_hour -1', { tz: 'UTC', remind_hour: -1 }],
    ['remind_hour 24', { tz: 'UTC', remind_hour: 24 }],
    ['unknown tz', { tz: 'Not/AZone', remind_hour: 18 }],
  ] as const)
    expect(await insertSub(a.h, sub({ endpoint: endpoint(), ...row })), why).toBeGreaterThanOrEqual(400)
  expect((await readSubs(a.h)).body, 'only the first subscription was stored').toEqual([{ endpoint: mine, owner: a.id, tz: 'Europe/Berlin', remind_hour: 7 }])

  const b = await signUp('reminder-other')
  const theirs = await readSubs(b.h)
  expect(theirs.status).toBe(200)
  expect(theirs.body).toEqual([])
  await fetch(byEndpoint(mine), { method: 'PATCH', headers: b.h, body: JSON.stringify({ remind_hour: 3 }) })
  await fetch(byEndpoint(mine), { method: 'DELETE', headers: b.h })
  expect(psql(`select remind_hour from public.push_subscription where endpoint = '${mine}'`), 'other user cannot update or delete').toBe('7')
  expect(await insertSub(b.h, sub({ endpoint: endpoint(), tz: 'UTC', owner: a.id })), "insert with another user's owner").toBeGreaterThanOrEqual(400)

  expect((await readSubs(anon)).status, 'anon read refused').toBeGreaterThanOrEqual(400)
  expect(await insertSub(anon, sub({ endpoint: endpoint(), tz: 'UTC', owner: a.id })), 'anon insert refused').toBeGreaterThanOrEqual(400)
  expect(psql(`select count(*) from public.push_subscription where owner = '${a.id}'`)).toBe('1')

  expect((await fetch(byEndpoint(mine), { method: 'DELETE', headers: a.h })).ok).toBe(true)
  expect((await readSubs(a.h)).body).toEqual([])
}, 60_000)

test('due reminders fire once at the local hour and skip days already trained', async () => {
  expect(env.SERVICE_ROLE_KEY, 'service role key from the local stack').toBeTruthy()
  // A fixed instant: 12:00 in Etc/GMT-2 (UTC+2) and 05:00 in Etc/GMT+5 (UTC-5), both on 2030-01-15.
  const at = '2030-01-15T10:00:00Z'
  const hour = 3_600_000
  const shift = (ms: number) => new Date(Date.parse(at) + ms).toISOString()

  const a = await signUp('due-east')
  const b = await signUp('due-west')
  const t = await signUp('due-trained')
  const east = endpoint(), west = endpoint(), trained = endpoint()
  expect(await insertSub(a.h, sub({ endpoint: east, tz: 'Etc/GMT-2', remind_hour: 12 }))).toBe(201)
  expect(await insertSub(b.h, sub({ endpoint: west, tz: 'Etc/GMT+5', remind_hour: 5 }))).toBe(201)
  expect(await insertSub(t.h, sub({ endpoint: trained, tz: 'Etc/GMT-2', remind_hour: 12 }))).toBe(201)
  // Started 11:00 local on 2030-01-15 in Etc/GMT-2.
  await finishedSession(t.h, '2030-01-15T09:00:00Z')

  const before = await due(service, shift(-hour))
  expect(before.status).toBe(200)
  for (const e of [east, west, trained]) expect(before.body, 'an hour early').not.toContain(e)

  const first = await due(service, at)
  expect(first.status).toBe(200)
  expect(first.body).toEqual(expect.arrayContaining([east, west]))
  expect(first.body, 'trained that local day').not.toContain(trained)

  const again = await due(service, at)
  expect(again.status).toBe(200)
  for (const e of [east, west, trained]) expect(again.body, 'same hour again').not.toContain(e)

  const next = await due(service, shift(24 * hour))
  expect(next.status).toBe(200)
  expect(next.body, 'next local day').toEqual(expect.arrayContaining([east, west, trained]))

  expect((await due(anon, shift(48 * hour))).status, 'anon refused').toBeGreaterThanOrEqual(400)
  expect((await due(a.h, shift(48 * hour))).status, 'user token refused').toBeGreaterThanOrEqual(400)
  expect(psql(`select count(*) from public.push_subscription where endpoint = '${east}' and last_sent_on = '2030-01-16'`), 'refused calls changed nothing').toBe('1')
}, 120_000)
