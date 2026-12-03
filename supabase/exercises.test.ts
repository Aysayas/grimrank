import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repo = fileURLToPath(new URL('..', import.meta.url))
const COPY = fileURLToPath(new URL('./data/exercises.json', import.meta.url))
const ASCEND = 'C:/dev/projects/fitness-app/data/exercises.json'

// Reads the running local stack's URL and anon key at test time; nothing is written to disk.
function localEnv(): Record<string, string> {
  let out = ''
  try { out = execSync('npx supabase status -o env', { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }) } catch { /* stack not running: asserted below */ }
  return Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
}

// Returns psql output, or the error text so a missing table fails on the assertion, not a throw.
function psql(sql: string) {
  try {
    return execSync(`docker exec supabase_db_grimrank psql -U postgres -tAc "${sql}"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch (e) {
    return `error: ${(e as { stderr?: string }).stderr ?? String(e)}`
  }
}

test('catalogue is seeded from the copied ascend exercise list', () => {
  expect(existsSync(COPY), 'supabase/data/exercises.json exists').toBe(true)
  const ascend = readFileSync(ASCEND, 'utf8')
  expect(readFileSync(COPY, 'utf8')).toBe(ascend)
  const list = JSON.parse(ascend) as { name: string }[]
  expect(list.length).toBe(442)

  expect(psql('select count(*) from public.exercise')).toBe(String(list.length))
  expect(psql('select count(distinct name) from public.exercise')).toBe(String(list.length))
  const bench = psql("select m.muscle || ':' || m.role from public.exercise_muscle m join public.exercise e on e.id = m.exercise_id where e.name = 'Bench Press' order by m.muscle")
  expect(bench.split(/\r?\n/).sort()).toEqual(['chest:direct', 'front_delts:indirect', 'triceps:indirect'])
  const muscles = psql("select count(*) from unnest(enum_range(null::public.muscle))")
  expect(muscles).toBe('18')
}, 60_000)

test('catalogue is read-only for users and hidden from anon', async () => {
  const env = localEnv()
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const signup = await fetch(`${env.API_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: env.ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `catalogue-${Date.now()}@example.com`, password: 'local-test-Pa55word!' }),
  })
  expect(signup.status).toBe(200)
  const token = ((await signup.json()) as { access_token?: string }).access_token
  expect(token).toBeTruthy()
  const user = { apikey: env.ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const rest = `${env.API_URL}/rest/v1`

  const read = await fetch(`${rest}/exercise?select=id,name&name=eq.Bench%20Press`, { headers: user })
  expect(read.status).toBe(200)
  const rows = (await read.json()) as { id: string }[]
  expect(rows.length).toBe(1)
  const muscles = await fetch(`${rest}/exercise_muscle?select=muscle&exercise_id=eq.${rows[0].id}`, { headers: user })
  expect(muscles.status).toBe(200)
  expect(((await muscles.json()) as unknown[]).length).toBe(3)

  const before = psql('select count(*) from public.exercise')
  const insert = await fetch(`${rest}/exercise`, { method: 'POST', headers: user, body: JSON.stringify({ name: 'Hacked Lift', movement_pattern: 'x' }) })
  expect(insert.ok).toBe(false)
  const update = await fetch(`${rest}/exercise?id=eq.${rows[0].id}`, { method: 'PATCH', headers: { ...user, Prefer: 'return=representation' }, body: JSON.stringify({ name: 'Renamed' }) })
  expect(update.ok).toBe(false)
  const del = await fetch(`${rest}/exercise?id=eq.${rows[0].id}`, { method: 'DELETE', headers: { ...user, Prefer: 'return=representation' } })
  expect(del.ok).toBe(false)
  const delMuscle = await fetch(`${rest}/exercise_muscle?exercise_id=eq.${rows[0].id}`, { method: 'DELETE', headers: { ...user, Prefer: 'return=representation' } })
  expect(delMuscle.ok).toBe(false)
  expect(psql('select count(*) from public.exercise')).toBe(before)
  expect(psql("select count(*) from public.exercise where name = 'Bench Press'")).toBe('1')
  expect(psql("select count(*) from public.exercise_muscle m join public.exercise e on e.id = m.exercise_id where e.name = 'Bench Press'")).toBe('3')

  const anon = await fetch(`${rest}/exercise?select=id&limit=1`, { headers: { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}` } })
  expect(anon.ok).toBe(false)
  expect(psql("select count(*) from pg_tables where schemaname = 'public' and has_table_privilege('anon', format('%I.%I', schemaname, tablename), 'select')")).toBe('0')
}, 60_000)
