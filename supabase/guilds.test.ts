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

// A fresh valid username: `u_` + 12 hex characters.
const newUsername = () => `u_${randomUUID().replace(/-/g, '').slice(0, 12)}`
// Guild names persist across runs and are unique, so each test's `Iron Orcs` gets a run suffix (18 characters).
const orcs = () => `Iron Orcs ${randomUUID().replace(/-/g, '').slice(0, 8)}`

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
async function lifter(tag: string, visibility = 'public'): Promise<User> {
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

const ok = async (p: ReturnType<typeof rpc>, what: string) => expect((await p).status, what).toBeLessThan(300)
const refused = async (p: ReturnType<typeof rpc>, what: string) => expect((await p).status, what).toBeGreaterThanOrEqual(400)

type Member = { username: string; display_name: string | null; week_sets: number; is_owner: boolean }
type Guild = { name: string; owner_username: string; is_owner: boolean; target_sets: number; week_sets: number; members: Member[] }

async function myGuild(u: User): Promise<Guild | null> {
  const r = await rpc(u.h, 'my_guild')
  expect(r.status, `${u.name} my_guild`).toBe(200)
  return r.body as Guild | null
}

const byName = (a: User, b: User) => (a.username < b.username ? -1 : 1)

async function exerciseId(h: Headers, name: string): Promise<string> {
  const r = await fetch(`${rest}/exercise?select=id&name=eq.${encodeURIComponent(name)}`, { headers: h })
  const [{ id }] = (await r.json()) as { id: string }[]
  return id
}

// SQL time a fraction `f` of the way from this ISO week's Monday 00:00 UTC to now: always this week, in the past.
const thisWeek = (f: number) => `(select ws + (now() - ws) * ${f} from (select date_trunc('week', now() at time zone 'UTC') at time zone 'UTC' ws) t)`
const daysAgo = (d: number) => `now() - interval '${d} days'`

// A free session of one exercise with `n` sets. `ended` is a SQL timestamptz expression; null = unfinished.
async function session(u: User, exercise: string, n: number, ended: string | null): Promise<string> {
  const start = await fetch(`${rest}/rpc/start_workout`, { method: 'POST', headers: u.h, body: JSON.stringify({}) })
  expect(start.status).toBe(200)
  const id = (await start.json()) as string
  expect((await fetch(`${rest}/session_exercise`, { method: 'POST', headers: u.h, body: JSON.stringify([{ session_id: id, exercise_id: exercise, position: 0 }]) })).status).toBe(201)
  const rows = Array.from({ length: n }, (_, i) => ({ id: randomUUID(), session_id: id, position: 0, set_number: i + 1, weight_kg: 50, reps: 5 }))
  if (rows.length) expect((await fetch(`${rest}/session_set`, { method: 'POST', headers: u.h, body: JSON.stringify(rows) })).status).toBe(201)
  if (ended) {
    const fin = await fetch(`${rest}/workout_session?id=eq.${id}`, { method: 'PATCH', headers: u.h, body: JSON.stringify({ ended_at: new Date().toISOString() }) })
    expect(fin.ok).toBe(true)
    expect(psql(`update public.workout_session set ended_at = ${ended}, started_at = ${ended} - interval '10 minutes' where id = '${id}'`)).toBe('UPDATE 1')
  }
  return id
}

test('a lifter with a profile creates one guild with a unique name', async () => {
  const a = await lifter('guild-a')
  const d = await lifter('guild-d')
  const name = orcs()

  await ok(rpc(a.h, 'create_guild', { p_name: name }), 'a creates')
  await refused(rpc(d.h, 'create_guild', { p_name: name.toLowerCase() }), 'same name in another case')
  await refused(rpc(d.h, 'create_guild', { p_name: name.toUpperCase() }), 'same name upper case')
  await refused(rpc(d.h, 'create_guild', { p_name: 'ab' }), 'name too short')
  await refused(rpc(d.h, 'create_guild', { p_name: '  ab  ' }), 'name too short after trimming')
  await refused(rpc(a.h, 'create_guild', { p_name: orcs() }), 'second guild while in one')
  const nobody = await signUp('guild-no-profile')
  await refused(rpc(nobody.h, 'create_guild', { p_name: orcs() }), 'creator without a profile')
  expect(await myGuild(d), 'refused creator is in no guild').toBeNull()

  expect(await myGuild(a)).toEqual({
    name, owner_username: a.username, is_owner: true, target_sets: 30, week_sets: 0,
    members: [{ username: a.username, display_name: a.name, week_sets: 0, is_owner: true }],
  })

  await refused(rpc(anon, 'my_guild'), 'anon my_guild')
  for (const table of ['guild', 'guild_member', 'guild_report']) {
    for (const [who, h] of [['anon', anon], ['a', a.h]] as const) {
      const r = await fetch(`${rest}/${table}?select=*`, { headers: h })
      const rows = r.status < 300 ? ((await r.json()) as unknown[]) : []
      expect(rows, `${who} selects ${table}`).toEqual([])
    }
  }
}, 60_000)

test('lifters join a guild by name up to ten members', async () => {
  const a = await lifter('join-a')
  const b = await lifter('join-b')
  const c = await lifter('join-c')
  const e = await lifter('join-e')
  const name = orcs()
  await ok(rpc(a.h, 'create_guild', { p_name: name }), 'a creates')
  await ok(rpc(b.h, 'join_guild', { p_name: name.toLowerCase() }), 'b joins by name in another case')

  const [first, second] = [a, b].sort(byName)
  const members = [first, second].map((u) => ({ username: u.username, display_name: u.name, week_sets: 0, is_owner: u === a }))
  for (const u of [a, b]) {
    expect(await myGuild(u), `${u.name} sees both`).toEqual({ name, owner_username: a.username, is_owner: u === a, target_sets: 60, week_sets: 0, members })
  }
  expect(await myGuild(c), 'a stranger sees nothing').toBeNull()

  const other = orcs()
  await ok(rpc(e.h, 'create_guild', { p_name: other }), 'e creates another guild')
  await refused(rpc(b.h, 'join_guild', { p_name: other }), 'b joins a second guild')
  await refused(rpc(c.h, 'join_guild', { p_name: orcs() }), 'unknown guild name')
  const nobody = await signUp('join-no-profile')
  await refused(rpc(nobody.h, 'join_guild', { p_name: name }), 'joiner without a profile')

  const p = await lifter('join-private', 'private')
  await ok(rpc(p.h, 'join_guild', { p_name: name }), 'private lifter joins')
  for (let i = 0; i < 7; i++) {
    const m = await lifter(`join-fill-${i}`)
    await ok(rpc(m.h, 'join_guild', { p_name: name }), `member ${i + 4} joins`)
  }
  const full = await myGuild(a)
  expect(full?.members.length, 'ten members').toBe(10)
  expect(full?.target_sets).toBe(300)
  expect(full?.members.find((m) => m.username === p.username)?.display_name, 'private non-friend name hidden').toBeNull()
  expect(full?.members.find((m) => m.username === b.username)?.display_name, 'public name shown').toBe(b.name)
  await refused(rpc(c.h, 'join_guild', { p_name: name }), 'eleventh member')
  expect(await myGuild(c)).toBeNull()
}, 120_000)

test("the weekly shared quest counts members' sets from this week", async () => {
  const a = await lifter('quest-a')
  const b = await lifter('quest-b')
  const outsider = await lifter('quest-outsider')
  const bench = await exerciseId(a.h, 'Bench Press')
  const name = orcs()
  await ok(rpc(a.h, 'create_guild', { p_name: name }), 'a creates')

  await session(b, bench, 2, thisWeek(0.3)) // logged before b joins: still counts
  await ok(rpc(b.h, 'join_guild', { p_name: name }), 'b joins')
  await session(a, bench, 3, thisWeek(0.5))
  await session(a, bench, 5, daysAgo(8)) // last week: adds nothing
  await session(a, bench, 4, null) // unfinished: adds nothing
  await session(outsider, bench, 6, thisWeek(0.5)) // not a member: adds nothing

  const g = await myGuild(a)
  expect(g?.target_sets).toBe(60)
  expect(g?.week_sets).toBe(5)
  expect(g?.members.map(({ username, week_sets }) => ({ username, week_sets })), 'ordered by week sets').toEqual([
    { username: a.username, week_sets: 3 },
    { username: b.username, week_sets: 2 },
  ])

  await session(a, bench, 27, thisWeek(0.6))
  await session(b, bench, 28, thisWeek(0.7))
  const done = await myGuild(b)
  expect(done?.week_sets, '30 sets each').toBe(60)
  expect(done!.week_sets >= done!.target_sets, 'quest reached').toBe(true)
}, 120_000)

test('members leave, the owner kicks and only a lone owner can leave', async () => {
  const a = await lifter('kick-a')
  const b = await lifter('kick-b')
  const c = await lifter('kick-c')
  const name = orcs()
  await ok(rpc(a.h, 'create_guild', { p_name: name }), 'a creates')
  await ok(rpc(b.h, 'join_guild', { p_name: name }), 'b joins')

  await ok(rpc(b.h, 'leave_guild'), 'b leaves')
  expect(await myGuild(b)).toBeNull()
  expect((await myGuild(a))?.members.map((m) => m.username), 'b dropped out').toEqual([a.username])

  await ok(rpc(b.h, 'join_guild', { p_name: name }), 'b rejoins after leaving')
  await refused(rpc(b.h, 'kick_member', { p_username: a.username }), 'b is not the owner')
  await ok(rpc(a.h, 'kick_member', { p_username: b.username }), 'a kicks b')
  expect(await myGuild(b), 'kicked b is out').toBeNull()
  expect((await myGuild(a))?.members.map((m) => m.username)).toEqual([a.username])
  await refused(rpc(b.h, 'join_guild', { p_name: name }), 'kicked b cannot rejoin')

  await ok(rpc(c.h, 'join_guild', { p_name: name }), 'c joins')
  await refused(rpc(a.h, 'leave_guild'), 'owner leaves while c is in')
  expect((await myGuild(a))?.members.length).toBe(2)
  await ok(rpc(c.h, 'leave_guild'), 'c leaves')
  await ok(rpc(a.h, 'leave_guild'), 'lone owner leaves')
  expect(await myGuild(a)).toBeNull()
  expect(psql(`select count(*) from public.guild where lower(name) = lower('${name}')`), 'guild deleted').toBe('0')
  await ok(rpc(b.h, 'create_guild', { p_name: name }), 'the name can be created again')
  expect((await myGuild(b))?.is_owner).toBe(true)
}, 90_000)

test('a lifter reports a guild once with a reason', async () => {
  const a = await lifter('report-a')
  const r = await lifter('report-r')
  const name = orcs()
  await ok(rpc(a.h, 'create_guild', { p_name: name }), 'a creates')

  await refused(rpc(r.h, 'report_guild', { p_name: name, p_reason: '   ' }), 'blank reason')
  await refused(rpc(r.h, 'report_guild', { p_name: name, p_reason: 'x'.repeat(501) }), 'reason over 500 characters')
  await refused(rpc(r.h, 'report_guild', { p_name: orcs(), p_reason: 'Rude name' }), 'unknown guild')
  await ok(rpc(r.h, 'report_guild', { p_name: name.toLowerCase(), p_reason: '  Rude name  ' }), 'r reports')
  await refused(rpc(r.h, 'report_guild', { p_name: name, p_reason: 'Again' }), 'second report from r')
  const nobody = await signUp('report-no-profile')
  await refused(rpc(nobody.h, 'report_guild', { p_name: name, p_reason: 'Rude name' }), 'reporter without a profile')
  await refused(rpc(anon, 'report_guild', { p_name: name, p_reason: 'Rude name' }), 'anon report')

  expect(psql(`select count(*) from public.guild_report gr join public.guild g on g.id = gr.guild_id where g.name = '${name}'`), 'one report stored').toBe('1')
  const read = await fetch(`${rest}/guild_report?select=*`, { headers: r.h })
  expect(read.status < 300 ? await read.json() : [], 'reports unreadable through the API').toEqual([])
}, 60_000)
