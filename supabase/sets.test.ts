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

// Returns psql output, or the error text so a missing table fails on the assertion, not a throw.
function psql(sql: string) {
  try {
    return execSync(`docker exec supabase_db_grimrank psql -U postgres -tAc "${sql}"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch (e) {
    return `error: ${(e as { stderr?: string }).stderr ?? String(e)}`
  }
}

test('session sets are private to their owner and upsert by id', async () => {
  const env = localEnv()
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const rest = `${env.API_URL}/rest/v1`
  const signUp = async (tag: string) => {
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
  const owner = await signUp('sets-owner')
  const other = await signUp('sets-other')

  // Owner's session with Bench Press at position 0.
  const start = await fetch(`${rest}/rpc/start_workout`, { method: 'POST', headers: owner, body: '{}' })
  expect(start.status).toBe(200)
  const sessionId = (await start.json()) as string
  const bench = await fetch(`${rest}/exercise?select=id&name=eq.Bench%20Press`, { headers: owner })
  const [{ id: exerciseId }] = (await bench.json()) as { id: string }[]
  const addExercise = await fetch(`${rest}/session_exercise`, { method: 'POST', headers: owner, body: JSON.stringify({ session_id: sessionId, exercise_id: exerciseId, position: 0 }) })
  expect(addExercise.status).toBe(201)

  const set = { id: randomUUID(), session_id: sessionId, position: 0, set_number: 1, weight_kg: 60, reps: 8 }
  const insert = await fetch(`${rest}/session_set`, { method: 'POST', headers: owner, body: JSON.stringify(set) })
  expect(insert.status, 'owner inserts a set').toBe(201)
  // A set queued offline and sent twice: upsert by id leaves one row.
  const again = await fetch(`${rest}/session_set`, { method: 'POST', headers: { ...owner, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(set) })
  expect(again.ok, 'second upsert of the same id').toBe(true)

  const mine = await fetch(`${rest}/session_set?select=id,set_number,weight_kg,reps&session_id=eq.${sessionId}`, { headers: owner })
  expect(mine.status).toBe(200)
  expect(await mine.json()).toEqual([{ id: set.id, set_number: 1, weight_kg: 60, reps: 8 }])

  const theirs = await fetch(`${rest}/session_set?select=id`, { headers: other })
  expect(theirs.status).toBe(200)
  expect(await theirs.json()).toEqual([])
  const intrude = await fetch(`${rest}/session_set`, { method: 'POST', headers: other, body: JSON.stringify({ ...set, id: randomUUID(), set_number: 2 }) })
  expect(intrude.ok, 'second user cannot insert into the first user\'s session').toBe(false)
  expect(psql(`select count(*) from public.session_set where session_id = '${sessionId}'`)).toBe('1')

  const anon = await fetch(`${rest}/session_set?select=id&limit=1`, { headers: { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}` } })
  expect(anon.ok).toBe(false)
  expect(psql("select count(*) from pg_tables where schemaname = 'public' and has_table_privilege('anon', format('%I.%I', schemaname, tablename), 'select')")).toBe('0')
}, 60_000)
