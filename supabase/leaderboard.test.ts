import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repo = fileURLToPath(new URL('..', import.meta.url))

// Reads the running local stack's URL and anon key at test time; nothing is written to disk.
function localEnv(): Record<string, string> {
  let out = ''
  try { out = execSync('npx supabase status -o env', { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }) } catch { /* stack not running: asserted below */ }
  return Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
}

// Returns psql output, or the error text so a failure shows on the assertion, not a throw.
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
type User = { h: Headers; id: string; username: string; name: string }
const anon: Headers = { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, 'Content-Type': 'application/json' }

// A fresh valid username. Newer runs sort first (fixed-width countdown), so at equal week XP this run's
// lifters beat earlier runs' public lifters for the 50-row cap of the shared `everyone` board.
const newUsername = () => `u${(9e12 - Date.now()).toString(36).padStart(9, '0')}${randomUUID().replace(/-/g, '').slice(0, 6)}`

async function signUp(tag: string): Promise<User> {
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const r = await fetch(`${env.API_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: env.ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${tag}-${Date.now()}-${randomUUID().slice(0, 8)}@example.com`, password: 'local-test-Pa55word!' }),
  })
  expect(r.status).toBe(200)
  const body = (await r.json()) as { access_token?: string; user?: { id: string } }
  expect(body.access_token).toBeTruthy()
  return { h: { apikey: env.ANON_KEY, Authorization: `Bearer ${body.access_token}`, 'Content-Type': 'application/json' }, id: body.user!.id, username: newUsername(), name: `Lifter ${tag}` }
}

// A signed-up user with a saved profile of the given visibility.
async function lifter(tag: string, visibility: string): Promise<User> {
  const u = await signUp(tag)
  const r = await fetch(`${rest}/profile`, { method: 'POST', headers: u.h, body: JSON.stringify({ username: u.username, display_name: u.name, visibility }) })
  expect(r.status, `${tag} profile`).toBe(201)
  return u
}

async function rpc(h: Headers, fn: string, args: object = {}) {
  const r = await fetch(`${rest}/rpc/${fn}`, { method: 'POST', headers: h, body: JSON.stringify(args) })
  const text = await r.text()
  return { status: r.status, body: text ? JSON.parse(text) : null }
}

async function befriend(a: User, b: User) {
  expect((await rpc(a.h, 'send_friend_request', { p_username: b.username })).status, `${a.name} -> ${b.name}`).toBeLessThan(300)
  const r = await fetch(`${rest}/friendship?requester=eq.${a.id}&addressee=eq.${b.id}`, { method: 'PATCH', headers: b.h, body: JSON.stringify({ status: 'accepted' }) })
  expect(r.status, `${b.name} accepts`).toBeLessThan(300)
}

async function exerciseId(h: Headers, name: string): Promise<string> {
  const r = await fetch(`${rest}/exercise?select=id&name=eq.${encodeURIComponent(name)}`, { headers: h })
  const [{ id }] = (await r.json()) as { id: string }[]
  return id
}

// SQL time a fraction `f` of the way from this ISO week's Monday 00:00 UTC to now: always this week, in the past.
const thisWeek = (f: number) => `(select ws + (now() - ws) * ${f} from (select date_trunc('week', now() at time zone 'UTC') at time zone 'UTC' ws) t)`
const daysAgo = (d: number) => `now() - interval '${d} days'`

type SetRow = [weight: number | null, reps: number]
// A free (non-routine) session of one exercise with the given sets, so its XP is 20 per set.
// `ended` is a SQL timestamptz expression; null = unfinished.
async function session(u: User, exercise: string, sets: SetRow[], ended: string | null): Promise<string> {
  const start = await fetch(`${rest}/rpc/start_workout`, { method: 'POST', headers: u.h, body: JSON.stringify({}) })
  expect(start.status).toBe(200)
  const id = (await start.json()) as string
  expect((await fetch(`${rest}/session_exercise`, { method: 'POST', headers: u.h, body: JSON.stringify([{ session_id: id, exercise_id: exercise, position: 0 }]) })).status).toBe(201)
  const rows = sets.map(([weight_kg, reps], i) => ({ id: randomUUID(), session_id: id, position: 0, set_number: i + 1, weight_kg, reps }))
  if (rows.length) expect((await fetch(`${rest}/session_set`, { method: 'POST', headers: u.h, body: JSON.stringify(rows) })).status).toBe(201)
  if (ended) {
    const fin = await fetch(`${rest}/workout_session?id=eq.${id}`, { method: 'PATCH', headers: u.h, body: JSON.stringify({ ended_at: new Date().toISOString() }) })
    expect(fin.ok).toBe(true)
    expect(psql(`update public.workout_session set ended_at = ${ended}, started_at = ${ended} - interval '10 minutes' where id = '${id}'`)).toBe('UPDATE 1')
  }
  return id
}

const sets = (n: number): SetRow[] => Array.from({ length: n }, () => [50, 5])
type Row = { rank: number; username: string; display_name: string; week_xp: number; level: number; is_me: boolean }

test("friends leaderboard ranks the caller and accepted friends by this week's xp", async () => {
  const a = await lifter('board-a', 'friends')
  const b = await lifter('board-b', 'friends')
  const c = await lifter('board-c', 'friends')
  const d = await lifter('board-d', 'public')
  const e = await lifter('board-e', 'public')
  await befriend(a, b)
  await befriend(c, a)
  expect((await rpc(d.h, 'send_friend_request', { p_username: a.username })).status, 'd -> a stays pending').toBeLessThan(300)

  const bench = await exerciseId(a.h, 'Bench Press')
  await session(a, bench, sets(2), thisWeek(0.5)) // 40 week XP
  await session(a, bench, sets(5), daysAgo(8)) // last week: level only (lifetime 140 -> level 2)
  await session(b, bench, sets(2), thisWeek(0.3)) // 40 week XP: ties a
  await session(d, bench, sets(4), thisWeek(0.4))
  await session(e, bench, sets(4), thisWeek(0.4))

  const r = await rpc(a.h, 'leaderboard', { p_scope: 'friends' })
  expect(r.status).toBe(200)
  const [first, second] = [a, b].sort((x, y) => (x.username < y.username ? -1 : 1))
  const row = (u: User, rank: number, week_xp: number, level: number): Row =>
    ({ rank, username: u.username, display_name: u.name, week_xp, level, is_me: u === a })
  const want = { [a.username]: row(a, 1, 40, 2), [b.username]: row(b, 1, 40, 1) }
  expect(r.body, 'ties share rank 1 ordered by username; c listed at 0 XP; d and e left out')
    .toEqual([want[first.username], want[second.username], row(c, 3, 0, 1)])
}, 90_000)

test('everyone leaderboard shows only profiles the caller may see', async () => {
  const a = await lifter('every-a', 'private')
  const fo = await lifter('every-fo-friend', 'friends')
  const pf = await lifter('every-private-friend', 'private')
  const pub = await lifter('every-public', 'public')
  const fs = await lifter('every-fo-stranger', 'friends')
  const ps = await lifter('every-private-stranger', 'private')
  await befriend(a, fo)
  await befriend(pf, a)

  // Enough week XP to land inside the 50-row cap above other runs' 0-XP public lifters.
  const bench = await exerciseId(a.h, 'Bench Press')
  for (const u of [a, fo, pf, fs, ps]) await session(u, bench, sets(15), thisWeek(0.5))
  await session(pub, bench, sets(10), thisWeek(0.5))

  const r = await rpc(a.h, 'leaderboard', { p_scope: 'everyone' })
  expect(r.status).toBe(200)
  const rows = r.body as Row[]
  const names = rows.map((x) => x.username)
  for (const u of [a, fo, pub]) expect(names, `${u.name} included`).toContain(u.username)
  for (const u of [pf, fs, ps]) expect(names, `${u.name} left out`).not.toContain(u.username)
  expect(rows.filter((x) => x.is_me).map((x) => x.username), 'only the caller is me').toEqual([a.username])
  expect(rows.length).toBeLessThanOrEqual(50)

  expect((await rpc(a.h, 'leaderboard', { p_scope: 'nope' })).status, 'unknown scope errors').toBeGreaterThanOrEqual(400)

  const nobody = await signUp('every-no-profile')
  for (const scope of ['friends', 'everyone']) {
    const n = await rpc(nobody.h, 'leaderboard', { p_scope: scope })
    expect(n.status).toBe(200)
    expect(n.body, `no profile, ${scope}`).toEqual([])
  }

  expect((await rpc(anon, 'leaderboard', { p_scope: 'everyone' })).status, 'anon leaderboard refused').toBeGreaterThanOrEqual(400)
}, 120_000)

test('activity feed lists finished workouts of the caller and visible friends', async () => {
  const a = await lifter('feed-a', 'friends')
  const b = await lifter('feed-b', 'friends')
  const pf = await lifter('feed-private-friend', 'private')
  const pending = await lifter('feed-pending', 'public')
  const stranger = await lifter('feed-stranger', 'public')
  await befriend(a, b)
  await befriend(pf, a)
  expect((await rpc(pending.h, 'send_friend_request', { p_username: a.username })).status, 'pending -> a').toBeLessThan(300)

  const bench = await exerciseId(a.h, 'Bench Press')
  await session(a, bench, [[50, 5], [60, 5]], thisWeek(0.2)) // 2 sets, 550 kg, 40 XP
  await session(a, bench, [[40, 10]], daysAgo(8)) // 1 set, 400 kg, 20 XP
  await session(a, bench, [[70, 5]], null) // unfinished
  await session(b, bench, [[100, 3], [null, 10]], thisWeek(0.6)) // bodyweight set adds 0: 2 sets, 300 kg, 40 XP
  for (const u of [pf, pending, stranger]) await session(u, bench, [[50, 5]], thisWeek(0.4))

  const r = await rpc(a.h, 'activity_feed')
  expect(r.status).toBe(200)
  const items = r.body as { username: string; display_name: string; ended_at: string; sets: number; volume_kg: number | string; xp: number }[]
  expect(items.map(({ username, display_name, sets, volume_kg, xp }) => ({ username, display_name, sets, volume_kg: Number(volume_kg), xp })), 'newest first')
    .toEqual([
      { username: b.username, display_name: b.name, sets: 2, volume_kg: 300, xp: 40 },
      { username: a.username, display_name: a.name, sets: 2, volume_kg: 550, xp: 40 },
      { username: a.username, display_name: a.name, sets: 1, volume_kg: 400, xp: 20 },
    ])
  const times = items.map((x) => Date.parse(x.ended_at))
  expect(times.every(Number.isFinite), 'ended_at set').toBe(true)
  expect([...times].sort((x, y) => y - x)).toEqual(times)

  expect((await rpc(anon, 'activity_feed')).status, 'anon activity_feed refused').toBeGreaterThanOrEqual(400)
}, 90_000)
