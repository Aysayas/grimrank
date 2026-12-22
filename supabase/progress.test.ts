import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import { clearOfHour } from './test-clock'

const repo = fileURLToPath(new URL('..', import.meta.url))
const MUSCLES = [
  'chest', 'upper_back', 'lats', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps',
  'forearms', 'abs', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves', 'tibialis',
]

// Reads the running local stack's URL and anon key at test time; nothing is written to disk.
function localEnv(): Record<string, string> {
  let out = ''
  try { out = execSync('npx supabase status -o env', { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }) } catch { /* stack not running: asserted below */ }
  return Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
}

// Returns psql output, or the error text so a missing function fails on the assertion, not a throw.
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

async function signUp(tag: string): Promise<Headers> {
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const r = await fetch(`${env.API_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: env.ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${tag}-${Date.now()}-${randomUUID().slice(0, 8)}@example.com`, password: 'local-test-Pa55word!' }),
  })
  expect(r.status).toBe(200)
  const token = ((await r.json()) as { access_token?: string }).access_token
  expect(token).toBeTruthy()
  return { apikey: env.ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
}

async function exerciseId(h: Headers, name: string): Promise<string> {
  const r = await fetch(`${rest}/exercise?select=id&name=eq.${encodeURIComponent(name)}`, { headers: h })
  const [{ id }] = (await r.json()) as { id: string }[]
  return id
}

async function routine(h: Headers, name: string, exercises: string[]): Promise<string> {
  const r = await fetch(`${rest}/routine`, { method: 'POST', headers: { ...h, Prefer: 'return=representation' }, body: JSON.stringify({ name }) })
  expect(r.status).toBe(201)
  const [{ id }] = (await r.json()) as { id: string }[]
  const items = exercises.map((exercise_id, position) => ({ routine_id: id, exercise_id, position }))
  expect((await fetch(`${rest}/routine_exercise`, { method: 'POST', headers: h, body: JSON.stringify(items) })).status).toBe(201)
  return id
}

// A session with one set per entry of `sets` (exercise ids). From a routine, positions follow the routine;
// otherwise each distinct exercise is added in order. `started`/`ended` are SQL timestamptz expressions; ended null = unfinished.
async function session(h: Headers, o: { routine?: string; exercises?: string[]; sets: string[]; started: string; ended: string | null }): Promise<string> {
  const start = await fetch(`${rest}/rpc/start_workout`, { method: 'POST', headers: h, body: JSON.stringify(o.routine ? { from_routine: o.routine } : {}) })
  expect(start.status).toBe(200)
  const id = (await start.json()) as string
  const order = o.exercises ?? [...new Set(o.sets)]
  if (!o.routine) {
    const rows = order.map((exercise_id, position) => ({ session_id: id, exercise_id, position }))
    if (rows.length) expect((await fetch(`${rest}/session_exercise`, { method: 'POST', headers: h, body: JSON.stringify(rows) })).status).toBe(201)
  }
  const counts: Record<number, number> = {}
  const sets = o.sets.map((ex) => {
    const position = order.indexOf(ex)
    counts[position] = (counts[position] ?? 0) + 1
    return { id: randomUUID(), session_id: id, position, set_number: counts[position], weight_kg: 50, reps: 5 }
  })
  if (sets.length) expect((await fetch(`${rest}/session_set`, { method: 'POST', headers: h, body: JSON.stringify(sets) })).status).toBe(201)
  if (o.ended) {
    const fin = await fetch(`${rest}/workout_session?id=eq.${id}`, { method: 'PATCH', headers: h, body: JSON.stringify({ ended_at: new Date().toISOString() }) })
    expect(fin.ok).toBe(true)
  }
  expect(psql(`update public.workout_session set started_at = ${o.started}${o.ended ? `, ended_at = ${o.ended}` : ''} where id = '${id}'`)).toBe('UPDATE 1')
  return id
}

async function rpc(h: Headers, name: string, args: object): Promise<{ status: number; body: unknown }> {
  const r = await fetch(`${rest}/rpc/${name}`, { method: 'POST', headers: h, body: JSON.stringify(args) })
  return { status: r.status, body: await r.json().catch(() => null) }
}

// The slice's three finished sessions plus one unfinished. s2 starts before s1 but ends after it.
let pushFixture: Promise<{ h: Headers; s1: string; s2: string; s3: string; open: string }> | undefined
function pushUser() {
  pushFixture ??= (async () => {
    const h = await signUp('progress-push')
    const bench = await exerciseId(h, 'Bench Press')
    const ohp = await exerciseId(h, 'Overhead press')
    const pushA = await routine(h, 'Push A', [bench, ohp])
    const s1 = await session(h, { routine: pushA, exercises: [bench, ohp], sets: [bench, bench, ohp], started: "now() - interval '2 hours'", ended: "now() - interval '100 minutes'" })
    const s2 = await session(h, { routine: pushA, exercises: [bench, ohp], sets: [bench], started: "now() - interval '3 hours'", ended: "now() - interval '90 minutes'" })
    const s3 = await session(h, { sets: [bench, bench, bench], started: "now() - interval '80 minutes'", ended: "now() - interval '70 minutes'" })
    const open = await session(h, { sets: [bench, bench, ohp, ohp], started: "now() - interval '10 minutes'", ended: null })
    return { h, s1, s2, s3, open }
  })()
  return pushFixture
}

test('sql tiers and levels follow the slice 14 ladder', () => {
  const tiers = psql("select string_agg(coalesce(public.tier_for(v), 'null'), ',' order by i) from unnest(array[0, 0.5, 1, 5.5, 6, 16, 31, 2640, 2641, 100000]::numeric[]) with ordinality t(v, i)")
  expect(tiers).toBe('null,null,F,F,E,D,C,EX,DX,DX')
  const levels = psql("select string_agg(concat_ws(':', l.level, l.xp_into, l.xp_next), ',' order by i) from unnest(array[0, 99, 100, 110, 299, 300]) with ordinality t(v, i), public.level_for_xp(v) l")
  expect(levels).toBe('1:0:100,1:99:100,2:0:200,2:10:200,2:199:200,3:0:300')
}, 60_000)

test('progress sums xp, level and muscle ranks from finished sessions only', async () => {
  const { h } = await pushUser()
  const p = await rpc(h, 'progress', { tz: 'UTC' })
  expect(p.status).toBe(200)
  const body = p.body as { xp: number; level: number; xp_into: number; xp_next: number; ranks: { muscle: string; tier: string | null }[] }
  expect(body).toMatchObject({ xp: 190, level: 2, xp_into: 90, xp_next: 200 })
  expect(body.ranks.map((r) => r.muscle)).toEqual(MUSCLES)
  const tier = Object.fromEntries(body.ranks.map((r) => [r.muscle, r.tier]))
  expect(tier).toMatchObject({ chest: 'E', front_delts: 'F', triceps: 'F', side_delts: null, lats: null })
  const credited = Object.fromEntries((body.ranks as { muscle: string; credited: number }[]).map((r) => [r.muscle, r.credited]))
  expect(credited).toMatchObject({ chest: 6, side_delts: 0.5, lats: 0 })
}, 60_000)

test('session reward matches slice 14 for each finished session', async () => {
  const { h, s1, s2, open } = await pushUser()
  expect((await rpc(h, 'session_reward', { p_session: s1 })).body).toEqual({
    xp: 110, quest: true, level: 2, level_up: true,
    rank_ups: [{ muscle: 'chest', tier: 'F' }, { muscle: 'front_delts', tier: 'F' }, { muscle: 'triceps', tier: 'F' }],
  })
  // s2 started first but ended after s1, so s1 counts as before it.
  expect((await rpc(h, 'session_reward', { p_session: s2 })).body).toEqual({ xp: 20, quest: false, level: 2, level_up: false, rank_ups: [] })
  const unfinished = await rpc(h, 'session_reward', { p_session: open })
  expect(unfinished.status).toBe(200)
  expect(unfinished.body).toBeNull()
}, 60_000)

// Longer than the streak test runs, so neither UTC midnight nor Manila midnight (16:00 UTC) passes mid-test.
const MARGIN = 90_000

test("day streak follows the 4-day gap rule in the caller's time zone", async () => {
  await clearOfHour(MARGIN)
  const streak = async (tag: string, daysAgo: number[]) => {
    const h = await signUp(`progress-streak-${tag}`)
    const bench = await exerciseId(h, 'Bench Press')
    for (const d of daysAgo) await session(h, { sets: [bench], started: `now() - interval '${d} days'`, ended: `now() - interval '${d} days' + interval '1 minute'` })
    return (await rpc(h, 'progress', { tz: 'UTC' })).body as { streak?: number } | null
  }
  expect((await streak('gap3', [6, 3, 0]))?.streak, '3-day gap keeps the run').toBe(7)
  expect((await streak('gap4', [4, 0]))?.streak, '4-day gap starts a new run').toBe(1)
  expect((await streak('lapsed', [4]))?.streak, 'last training day 4 days ago').toBe(0)

  // 23:30 UTC on the day before Manila's today is 07:30 today in Manila (UTC+8).
  const h = await signUp('progress-streak-manila')
  const bench = await exerciseId(h, 'Bench Press')
  const late = "(((now() at time zone 'Asia/Manila')::date - 1) + time '23:30') at time zone 'UTC'"
  await session(h, { sets: [bench], started: late, ended: `${late} + interval '1 minute'` })
  expect(psql(`select to_char(${late} at time zone 'UTC', 'HH24:MI')`)).toBe('23:30')
  expect(((await rpc(h, 'progress', { tz: 'Asia/Manila' })).body as { streak?: number } | null)?.streak).toBe(1)
}, 120_000 + MARGIN)

test('progress is read through rls and cannot be written by the user', async () => {
  const { s1 } = await pushUser()
  const other = await signUp('progress-other')
  const p = await rpc(other, 'progress', { tz: 'UTC' })
  expect(p.status).toBe(200)
  const body = p.body as { xp: number; level: number; streak: number; ranks: { tier: string | null }[] }
  expect(body).toMatchObject({ xp: 0, level: 1, streak: 0 })
  expect(body.ranks).toHaveLength(18)
  expect(body.ranks.every((r) => r.tier === null)).toBe(true)
  const theirs = await rpc(other, 'session_reward', { p_session: s1 })
  expect(theirs.status).toBe(200)
  expect(theirs.body).toBeNull()

  const anon = { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, 'Content-Type': 'application/json' }
  expect((await rpc(anon, 'progress', { tz: 'UTC' })).status, 'anon progress refused').toBeGreaterThanOrEqual(400)
  expect((await rpc(anon, 'session_reward', { p_session: s1 })).status, 'anon session_reward refused').toBeGreaterThanOrEqual(400)

  expect(psql("select count(*) || ':' || bool_or(prosecdef)::text from pg_proc where pronamespace = 'public'::regnamespace and proname in ('tier_for', 'level_for_xp', 'progress', 'session_reward')")).toBe('4:false')
  expect(psql("select count(*) from information_schema.columns c join information_schema.tables t using (table_schema, table_name) where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.column_name in ('xp', 'level', 'tier')")).toBe('0')
}, 60_000)
