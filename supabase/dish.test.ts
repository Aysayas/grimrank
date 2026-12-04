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

async function post(h: Headers, table: string, row: object, query = '', prefer?: string): Promise<number> {
  const headers = prefer ? { ...h, Prefer: prefer } : h
  return (await fetch(`${rest}/${table}${query}`, { method: 'POST', headers, body: JSON.stringify(row) })).status
}

async function read(h: Headers, table: string, select: string): Promise<unknown> {
  const r = await fetch(`${rest}/${table}?select=${select}`, { headers: h })
  expect(r.status, `${table} select`).toBe(200)
  return r.json()
}

const ING = (name: string, grams: number) => ({ name, source: 'ph', ref: '168878', grams, kcal_100g: 130, protein_100g: 2.69 })
const DISH = { name: 'Kanin at itlog', kcal_100g: 138.3, protein_100g: 6, ingredients: [ING('Kanin', 200), { name: 'Itlog', source: 'ph', ref: '173424', grams: 100, kcal_100g: 155, protein_100g: 12.58 }] }
const PLAIN = { name: 'Protein shake', kcal_100g: 400, protein_100g: 80 }
const COLS = 'owner,name,kcal_100g,protein_100g,ingredients'

test('a dish saves as an owner-only custom food with its ingredients and bad ingredient lists are refused', async () => {
  const a = await signUp('dish-owner')
  expect(await post(a.h, 'custom_food', DISH), 'insert dish').toBe(201)
  expect(await read(a.h, 'custom_food', COLS), 'dish reads back unchanged').toEqual([{ owner: a.id, ...DISH }])
  expect(await post(a.h, 'custom_food', PLAIN), 'insert plain custom food').toBe(201)
  expect(await read(a.h, 'custom_food', `${COLS}&name=eq.Protein%20shake`), 'plain custom food has no ingredients').toEqual([{ owner: a.id, ...PLAIN, ingredients: null }])

  const bad: [string, unknown][] = [
    ['ingredients an object', {}],
    ['ingredients empty', []],
    ['31 ingredients', Array.from({ length: 31 }, (_, i) => ING(`Item ${i}`, 10))],
  ]
  for (const [why, ingredients] of bad) expect(await post(a.h, 'custom_food', { ...DISH, name: why, ingredients }), why).toBeGreaterThanOrEqual(400)
  expect(psql(`select count(*) from public.custom_food where owner = '${a.id}'`)).toBe('2')

  const b = await signUp('dish-stranger')
  expect(await read(b.h, 'custom_food', COLS), "stranger sees none of the owner's dishes").toEqual([])
  expect((await fetch(`${rest}/custom_food?select=owner`, { headers: anon })).status, 'anon select refused').toBeGreaterThanOrEqual(400)
}, 60_000)
