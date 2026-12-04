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
const DAY = 86_400_000
// Longer than the slowest test here, so no UTC midnight or Monday passes mid-test.
const MARGIN = 90_000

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

type Set = { ex: string; kg: number | null; reps: number }

// A session with the given sets, each distinct exercise added in order. `started`/`ended` are SQL timestamptz expressions; ended null = unfinished.
async function session(h: Headers, o: { sets: Set[]; started: string; ended: string | null }): Promise<string> {
  const start = await fetch(`${rest}/rpc/start_workout`, { method: 'POST', headers: h, body: '{}' })
  expect(start.status).toBe(200)
  const id = (await start.json()) as string
  const order = [...new Set(o.sets.map((s) => s.ex))]
  const rows = order.map((exercise_id, position) => ({ session_id: id, exercise_id, position }))
  expect((await fetch(`${rest}/session_exercise`, { method: 'POST', headers: h, body: JSON.stringify(rows) })).status).toBe(201)
  const counts: Record<number, number> = {}
  const sets = o.sets.map((s) => {
    const position = order.indexOf(s.ex)
    counts[position] = (counts[position] ?? 0) + 1
    return { id: randomUUID(), session_id: id, position, set_number: counts[position], weight_kg: s.kg, reps: s.reps }
  })
  expect((await fetch(`${rest}/session_set`, { method: 'POST', headers: h, body: JSON.stringify(sets) })).status).toBe(201)
  expect(psql(`update public.workout_session set started_at = ${o.started}${o.ended ? `, ended_at = ${o.ended}` : ''} where id = '${id}'`)).toBe('UPDATE 1')
  return id
}

async function rpc(h: Headers, name: string, args: object): Promise<{ status: number; body: unknown }> {
  const r = await fetch(`${rest}/rpc/${name}`, { method: 'POST', headers: h, body: JSON.stringify(args) })
  return { status: r.status, body: await r.json().catch(() => null) }
}

type Dashboard = {
  muscles: { muscle: string; tier: string | null; sets: number; week_sets: number }[]
  weekly: { week_start: string; volume: number; sets: number }[]
  lifts: { exercise_id: string; name: string; points: { day: string; best_kg: number }[] }[]
}

const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10)
// Monday 00:00 UTC of the ISO week holding `ms`.
const mondayOf = (ms: number) => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - ((d.getUTCDay() + 6) % 7) * DAY }

// This week: Bench 60x8 twice, OHP 40x5, one bodyweight Pull Ups set; 14 days ago: Bench 50x10; plus an unfinished session.
let lifterFixture: Promise<{ h: Headers; now: number }> | undefined
function lifter() {
  lifterFixture ??= (async () => {
    const now = await clearOfHour(MARGIN)
    const h = await signUp('dashboard-lifter')
    const bench = await exerciseId(h, 'Bench Press')
    const ohp = await exerciseId(h, 'Overhead press')
    const pull = await exerciseId(h, 'Pull Ups')
    await session(h, {
      sets: [{ ex: bench, kg: 60, reps: 8 }, { ex: bench, kg: 60, reps: 8 }, { ex: ohp, kg: 40, reps: 5 }, { ex: pull, kg: null, reps: 6 }],
      started: 'now()', ended: "now() + interval '1 minute'",
    })
    await session(h, { sets: [{ ex: bench, kg: 50, reps: 10 }], started: "now() - interval '14 days'", ended: "now() - interval '14 days' + interval '1 minute'" })
    await session(h, { sets: [{ ex: bench, kg: 100, reps: 10 }, { ex: ohp, kg: 80, reps: 10 }], started: 'now()', ended: null })
    return { h, now }
  })()
  return lifterFixture
}

test('dashboard is empty for a new lifter with eight zero weeks ending this week', async () => {
  const now = await clearOfHour(MARGIN)
  const h = await signUp('dashboard-new')
  const d = await rpc(h, 'dashboard', { tz: 'UTC' })
  expect(d.status).toBe(200)
  const body = d.body as Dashboard
  expect(body.muscles.map((m) => m.muscle)).toEqual(MUSCLES)
  for (const m of body.muscles) expect(m).toEqual({ muscle: m.muscle, tier: null, sets: 0, week_sets: 0 })
  const monday = mondayOf(now)
  expect(body.weekly).toEqual(Array.from({ length: 8 }, (_, i) => ({ week_start: ymd(monday - (7 - i) * 7 * DAY), volume: 0, sets: 0 })))
  expect(body.lifts).toEqual([])
}, 60_000 + MARGIN)

test('dashboard sums muscle sets, weekly volume and best lifts from finished sessions only', async () => {
  const { h, now } = await lifter()
  const d = await rpc(h, 'dashboard', { tz: 'UTC' })
  expect(d.status).toBe(200)
  const body = d.body as Dashboard
  expect(body.muscles.map((m) => m.muscle)).toEqual(MUSCLES)
  const ranks = ((await rpc(h, 'progress', { tz: 'UTC' })).body as { ranks: { muscle: string; tier: string | null }[] }).ranks
  const progressTier = Object.fromEntries(ranks.map((r) => [r.muscle, r.tier]))
  for (const m of body.muscles) expect(m.tier, `${m.muscle} tier as in progress()`).toBe(progressTier[m.muscle])
  const muscle = Object.fromEntries(body.muscles.map((m) => [m.muscle, m]))
  // Bench: chest direct, triceps/front delts indirect. OHP: front delts/triceps direct, side delts indirect. Pull Ups: lats direct.
  expect(muscle.chest).toMatchObject({ sets: 3, week_sets: 2 })
  expect(muscle.triceps).toMatchObject({ sets: 2.5, week_sets: 2 })
  expect(muscle.side_delts).toMatchObject({ sets: 0.5, week_sets: 0.5 })
  expect(muscle.lats).toMatchObject({ sets: 1, week_sets: 1 })

  const monday = mondayOf(now)
  expect(body.weekly.map((w) => w.week_start)).toEqual(Array.from({ length: 8 }, (_, i) => ymd(monday - (7 - i) * 7 * DAY)))
  expect(body.weekly[7]).toMatchObject({ volume: 1160, sets: 4 })
  expect(body.weekly[5]).toMatchObject({ volume: 500, sets: 1 })
  for (const i of [0, 1, 2, 3, 4, 6]) expect(body.weekly[i]).toMatchObject({ volume: 0, sets: 0 })

  expect(body.lifts.map((l) => l.name)).toEqual(['Bench Press', 'Overhead press'])
  expect(body.lifts[0]).toMatchObject({ exercise_id: await exerciseId(h, 'Bench Press') })
  expect(body.lifts[0].points).toEqual([{ day: ymd(now - 14 * DAY), best_kg: 50 }, { day: ymd(now), best_kg: 60 }])
  expect(body.lifts[1].points).toEqual([{ day: ymd(now), best_kg: 40 }])
}, 120_000 + MARGIN)

test('dashboard is private to its owner and closed to anon', async () => {
  await lifter()
  const other = await signUp('dashboard-other')
  const d = await rpc(other, 'dashboard', { tz: 'UTC' })
  expect(d.status).toBe(200)
  const body = d.body as Dashboard
  expect(body.muscles).toHaveLength(18)
  expect(body.muscles.every((m) => m.tier === null && m.sets === 0 && m.week_sets === 0)).toBe(true)
  expect(body.weekly).toHaveLength(8)
  expect(body.weekly.every((w) => w.volume === 0 && w.sets === 0)).toBe(true)
  expect(body.lifts).toEqual([])

  const anon = { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, 'Content-Type': 'application/json' }
  expect((await rpc(anon, 'dashboard', { tz: 'UTC' })).status, 'anon dashboard refused').toBeGreaterThanOrEqual(400)
  expect(psql("select count(*) || ':' || bool_or(prosecdef)::text from pg_proc where pronamespace = 'public'::regnamespace and proname = 'dashboard'")).toBe('1:false')
}, 120_000 + MARGIN)
