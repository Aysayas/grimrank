import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import { clearOfHour } from './test-clock'

const repo = fileURLToPath(new URL('..', import.meta.url))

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
type User = { h: Headers; id: string }
const anon: Headers = { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, 'Content-Type': 'application/json' }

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
  return { h: { apikey: env.ANON_KEY, Authorization: `Bearer ${body.access_token}`, 'Content-Type': 'application/json' }, id: body.user!.id }
}

async function exerciseId(h: Headers, name: string): Promise<string> {
  const r = await fetch(`${rest}/exercise?select=id&name=eq.${encodeURIComponent(name)}`, { headers: h })
  const [{ id }] = (await r.json()) as { id: string }[]
  return id
}

// A free session with one set; `started`/`ended` are SQL timestamptz expressions; ended null = unfinished.
async function session(h: Headers, o: { exercise: string; started: string; ended: string | null }): Promise<string> {
  const start = await fetch(`${rest}/rpc/start_workout`, { method: 'POST', headers: h, body: JSON.stringify({}) })
  expect(start.status).toBe(200)
  const id = (await start.json()) as string
  expect((await fetch(`${rest}/session_exercise`, { method: 'POST', headers: h, body: JSON.stringify([{ session_id: id, exercise_id: o.exercise, position: 0 }]) })).status).toBe(201)
  expect((await fetch(`${rest}/session_set`, { method: 'POST', headers: h, body: JSON.stringify([{ id: randomUUID(), session_id: id, position: 0, set_number: 1, weight_kg: 50, reps: 5 }]) })).status).toBe(201)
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

async function insertCheckin(h: Headers, row: object): Promise<number> {
  return (await fetch(`${rest}/weekly_checkin`, { method: 'POST', headers: h, body: JSON.stringify(row) })).status
}

// UTC calendar dates as YYYY-MM-DD, from the database clock read at the start of each date-based test.
const DAY = 86_400_000
// Longer than any test below runs, so no whole UTC hour (date, week or zone edge) passes mid-test.
const MARGIN = 90_000
let dbNow = 0
const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const todayUtc = () => Date.parse(isoDate(dbNow))
// Monday of the UTC week `weeksAgo` weeks back.
const mondayUtc = (weeksAgo = 0) => {
  const t = todayUtc()
  return isoDate(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY - weeksAgo * 7 * DAY)
}

type Motivation = { days_since: number | null; week_start: string; week_days: number; checkin: { energy: number; soreness: number; plan_days: number } | null }

test('weekly check-ins are one per week and private to their owner', async () => {
  dbNow = await clearOfHour(MARGIN)
  const a = await signUp('checkin-owner')
  const monday = mondayUtc()
  expect(await insertCheckin(a.h, { week_start: monday, energy: 3, soreness: 2, plan_days: 4 })).toBe(201)
  const read = await fetch(`${rest}/weekly_checkin?select=owner,week_start,energy,soreness,plan_days`, { headers: a.h })
  expect(read.status).toBe(200)
  expect(await read.json()).toEqual([{ owner: a.id, week_start: monday, energy: 3, soreness: 2, plan_days: 4 }])
  expect(await insertCheckin(a.h, { week_start: monday, energy: 4, soreness: 1, plan_days: 5 }), 'second check-in for the same week').toBeGreaterThanOrEqual(400)

  // Each bad row uses its own past Monday so a duplicate key cannot hide the check that refuses it.
  const tuesday = isoDate(Date.parse(mondayUtc(1)) + DAY)
  expect(await insertCheckin(a.h, { week_start: tuesday, energy: 3, soreness: 2, plan_days: 4 }), 'week_start not a Monday').toBeGreaterThanOrEqual(400)
  const bad: [string, object][] = [
    ['energy 0', { energy: 0, soreness: 2, plan_days: 4 }],
    ['energy 6', { energy: 6, soreness: 2, plan_days: 4 }],
    ['soreness 6', { energy: 3, soreness: 6, plan_days: 4 }],
    ['plan_days 0', { energy: 3, soreness: 2, plan_days: 0 }],
    ['plan_days 8', { energy: 3, soreness: 2, plan_days: 8 }],
  ]
  for (const [i, [why, row]] of bad.entries())
    expect(await insertCheckin(a.h, { week_start: mondayUtc(i + 2), ...row }), why).toBeGreaterThanOrEqual(400)
  const rows = await fetch(`${rest}/weekly_checkin?select=week_start`, { headers: a.h })
  expect(await rows.json(), 'only the first check-in was stored').toEqual([{ week_start: monday }])

  const b = await signUp('checkin-other')
  const theirs = await fetch(`${rest}/weekly_checkin?select=week_start`, { headers: b.h })
  expect(theirs.status).toBe(200)
  expect(await theirs.json()).toEqual([])
  expect(await insertCheckin(b.h, { owner: a.id, week_start: mondayUtc(1), energy: 3, soreness: 2, plan_days: 4 }), "insert with another user's owner").toBeGreaterThanOrEqual(400)

  expect((await fetch(`${rest}/weekly_checkin?select=week_start`, { headers: anon })).status, 'anon read refused').toBeGreaterThanOrEqual(400)
  expect(await insertCheckin(anon, { owner: a.id, week_start: mondayUtc(1), energy: 3, soreness: 2, plan_days: 4 }), 'anon insert refused').toBeGreaterThanOrEqual(400)
  expect(psql(`select count(*) from public.weekly_checkin where owner = '${a.id}'`)).toBe('1')
}, 60_000 + MARGIN)

test("motivation counts days since training and this week's training days in the caller's time zone", async () => {
  dbNow = await clearOfHour(MARGIN)
  const fresh = await signUp('motivation-fresh')
  const empty = await rpc(fresh.h, 'motivation', { tz: 'UTC' })
  expect(empty.status).toBe(200)
  expect(empty.body).toEqual({ days_since: null, week_start: mondayUtc(), week_days: 0, checkin: null })

  const { h } = await signUp('motivation-days')
  const bench = await exerciseId(h, 'Bench Press')
  await session(h, { exercise: bench, started: "now() - interval '5 days'", ended: "now() - interval '5 days' + interval '1 minute'" })
  await session(h, { exercise: bench, started: "now() - interval '2 days'", ended: "now() - interval '2 days' + interval '1 minute'" })
  await session(h, { exercise: bench, started: "now() - interval '10 minutes'", ended: null })
  const monday = mondayUtc()
  // Only training days on or after this week's Monday count; the unfinished session today does not.
  const weekDays = [5, 2].filter((d) => isoDate(todayUtc() - d * DAY) >= monday).length
  const m = await rpc(h, 'motivation', { tz: 'UTC' })
  expect(m.status).toBe(200)
  expect(m.body).toEqual({ days_since: 2, week_start: monday, week_days: weekDays, checkin: null })

  // Whole-hour zones picked from the database clock: one where local time is 00:xx (an hour ago was yesterday), one at 02:00-22:59.
  const zones = Array.from({ length: 27 }, (_, i) => i - 14).map((n) => (n === 0 ? 'Etc/GMT' : `Etc/GMT${n > 0 ? '+' : '-'}${Math.abs(n)}`))
  const hour = (tz: string) => Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(new Date(dbNow)))
  const midnight = zones.find((tz) => hour(tz) === 0)
  const daytime = zones.find((tz) => hour(tz) >= 2 && hour(tz) <= 22)
  expect(midnight && daytime, 'zones found').toBeTruthy()

  const late = await signUp('motivation-tz')
  await session(late.h, { exercise: bench, started: "now() - interval '1 hour'", ended: "now() - interval '50 minutes'" })
  expect(((await rpc(late.h, 'motivation', { tz: midnight })).body as Motivation | null)?.days_since, `${midnight}: yesterday`).toBe(1)
  expect(((await rpc(late.h, 'motivation', { tz: daytime })).body as Motivation | null)?.days_since, `${daytime}: today`).toBe(0)
}, 120_000 + MARGIN)

test("motivation returns only this week's own check-in and is closed to anon", async () => {
  dbNow = await clearOfHour(MARGIN)
  const a = await signUp('motivation-checkin')
  const bench = await exerciseId(a.h, 'Bench Press')
  await session(a.h, { exercise: bench, started: "(date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')", ended: 'now()' })
  expect(await insertCheckin(a.h, { week_start: mondayUtc(1), energy: 1, soreness: 5, plan_days: 2 })).toBe(201)
  expect(await insertCheckin(a.h, { week_start: mondayUtc(), energy: 4, soreness: 2, plan_days: 5 })).toBe(201)
  const mine = await rpc(a.h, 'motivation', { tz: 'UTC' })
  expect(mine.status).toBe(200)
  expect(mine.body).toMatchObject({ days_since: 0, week_days: 1, checkin: { energy: 4, soreness: 2, plan_days: 5 } })

  const lastWeekOnly = await signUp('motivation-lastweek')
  expect(await insertCheckin(lastWeekOnly.h, { week_start: mondayUtc(1), energy: 2, soreness: 3, plan_days: 3 })).toBe(201)
  const lw = await rpc(lastWeekOnly.h, 'motivation', { tz: 'UTC' })
  expect(lw.status).toBe(200)
  expect((lw.body as Motivation | null)?.checkin, 'only last week stored').toBeNull()

  const other = await signUp('motivation-stranger')
  const o = await rpc(other.h, 'motivation', { tz: 'UTC' })
  expect(o.status).toBe(200)
  expect(o.body).toEqual({ days_since: null, week_start: mondayUtc(), week_days: 0, checkin: null })

  expect((await rpc(anon, 'motivation', { tz: 'UTC' })).status, 'anon motivation refused').toBeGreaterThanOrEqual(400)
  expect(psql("select count(*) || ':' || bool_or(prosecdef)::text from pg_proc where pronamespace = 'public'::regnamespace and proname = 'motivation'")).toBe('1:false')
}, 60_000 + MARGIN)
