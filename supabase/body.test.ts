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

async function insert(h: Headers, row: object): Promise<number> {
  return (await fetch(`${rest}/body_entry`, { method: 'POST', headers: h, body: JSON.stringify(row) })).status
}

// Same request supabase-js sends for upsert(…, { onConflict: 'owner,day' }).
async function upsert(h: Headers, row: object): Promise<number> {
  const r = await fetch(`${rest}/body_entry?on_conflict=owner,day`, { method: 'POST', headers: { ...h, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(row) })
  return r.status
}

const COLS = 'day,weight_kg,waist_cm,chest_cm,hips_cm,arm_cm,thigh_cm,note'

test('body entries save one per day and refuse empty or out-of-range values', async () => {
  const a = await signUp('body-owner')
  expect(await insert(a.h, { day: '2026-03-01', weight_kg: 80.5, waist_cm: 85, note: 'Leaner' })).toBe(201)
  const read = await fetch(`${rest}/body_entry?select=owner,${COLS}`, { headers: a.h })
  expect(read.status).toBe(200)
  expect(await read.json()).toEqual([{ owner: a.id, day: '2026-03-01', weight_kg: 80.5, waist_cm: 85, chest_cm: null, hips_cm: null, arm_cm: null, thigh_cm: null, note: 'Leaner' }])

  expect(await upsert(a.h, { day: '2026-03-01', weight_kg: 80, chest_cm: 100, note: 'Same day' }), 'upsert same day').toBeLessThan(300)
  const after = await fetch(`${rest}/body_entry?select=${COLS}`, { headers: a.h })
  expect(await after.json(), 'one row with the new values').toEqual([{ day: '2026-03-01', weight_kg: 80, waist_cm: null, chest_cm: 100, hips_cm: null, arm_cm: null, thigh_cm: null, note: 'Same day' }])

  // Each bad row uses its own day so a duplicate key cannot hide the check that refuses it.
  const bad: [string, object][] = [
    ['no numbers and a blank note', { day: '2026-03-02', note: '   ' }],
    ['no numbers and no note', { day: '2026-03-03' }],
    ['weight 10 kg', { day: '2026-03-04', weight_kg: 10 }],
    ['waist 500 cm', { day: '2026-03-05', waist_cm: 500 }],
  ]
  for (const [why, row] of bad) expect(await insert(a.h, row), why).toBeGreaterThanOrEqual(400)
  expect(psql(`select count(*) from public.body_entry where owner = '${a.id}'`)).toBe('1')
}, 60_000)

test('body entries are private to their owner and no photo is stored on the server', async () => {
  const a = await signUp('body-private')
  expect(await insert(a.h, { day: '2026-03-01', weight_kg: 80, note: 'Mine' })).toBe(201)

  const b = await signUp('body-stranger')
  const theirs = await fetch(`${rest}/body_entry?select=day`, { headers: b.h })
  expect(theirs.status).toBe(200)
  expect(await theirs.json()).toEqual([])
  await fetch(`${rest}/body_entry?owner=eq.${a.id}`, { method: 'PATCH', headers: b.h, body: JSON.stringify({ weight_kg: 99, note: 'hacked' }) })
  await fetch(`${rest}/body_entry?owner=eq.${a.id}`, { method: 'DELETE', headers: b.h })
  expect(psql(`select weight_kg || ':' || note from public.body_entry where owner = '${a.id}'`), "stranger's update and delete changed nothing").toBe('80:Mine')

  expect((await fetch(`${rest}/body_entry?select=day`, { headers: anon })).status, 'anon select refused').toBeGreaterThanOrEqual(400)
  expect(await insert(anon, { owner: a.id, day: '2026-03-02', weight_kg: 80 }), 'anon insert refused').toBeGreaterThanOrEqual(400)

  expect(psql("select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'body_entry'"), 'body_entry exists').not.toBe('0')
  expect(psql("select count(*) from information_schema.columns where table_schema = 'public' and column_name ilike '%photo%'"), 'no photo column').toBe('0')
  expect(psql('select count(*) from storage.buckets'), 'no storage bucket').toBe('0')
}, 60_000)
