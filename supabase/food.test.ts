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

// Same request supabase-js sends for upsert(…, { onConflict: 'owner' }).
const upsertTarget = (h: Headers, row: object) => post(h, 'nutrition_target', row, '?on_conflict=owner', 'resolution=merge-duplicates')

async function read(h: Headers, table: string, select: string): Promise<unknown> {
  const r = await fetch(`${rest}/${table}?select=${select}`, { headers: h })
  expect(r.status, `${table} select`).toBe(200)
  return r.json()
}

const ENTRY = { day: '2026-03-01', meal: 'lunch', name: 'Protein shake', source: 'custom', source_ref: null, grams: 50, kcal_100g: 400, protein_100g: 80 }
const ENTRY_COLS = 'day,meal,name,source,source_ref,grams,kcal_100g,protein_100g'
const CUSTOM = { name: 'Protein shake', kcal_100g: 400, protein_100g: 80 }
const TABLES = ['food_entry', 'custom_food', 'nutrition_target']

test('food entries, custom foods and targets save and refuse bad values', async () => {
  const a = await signUp('food-owner')
  expect(await post(a.h, 'food_entry', ENTRY), 'insert food entry').toBe(201)
  expect(await read(a.h, 'food_entry', `owner,${ENTRY_COLS}`)).toEqual([{ owner: a.id, ...ENTRY }])
  expect(await post(a.h, 'custom_food', CUSTOM), 'insert custom food').toBe(201)
  expect(await read(a.h, 'custom_food', 'owner,name,kcal_100g,protein_100g')).toEqual([{ owner: a.id, ...CUSTOM }])

  expect(await post(a.h, 'nutrition_target', { kcal: 2500, protein_g: 160 }), 'insert target').toBe(201)
  expect(await upsertTarget(a.h, { kcal: 2200, protein_g: 150 }), 'upsert target').toBeLessThan(300)
  expect(await read(a.h, 'nutrition_target', 'owner,kcal,protein_g'), 'one target row with the new values').toEqual([{ owner: a.id, kcal: 2200, protein_g: 150 }])

  const bad: [string, string, object][] = [
    ['grams 0', 'food_entry', { ...ENTRY, grams: 0 }],
    ['kcal per 100 g 1000', 'food_entry', { ...ENTRY, kcal_100g: 1000 }],
    ['meal brunch', 'food_entry', { ...ENTRY, meal: 'brunch' }],
    ['source ai', 'food_entry', { ...ENTRY, source: 'ai' }],
    ['blank entry name', 'food_entry', { ...ENTRY, name: '   ' }],
    ['blank custom food name', 'custom_food', { ...CUSTOM, name: '' }],
    ['custom food kcal per 100 g 1000', 'custom_food', { ...CUSTOM, kcal_100g: 1000 }],
  ]
  for (const [why, table, row] of bad) expect(await post(a.h, table, row), why).toBeGreaterThanOrEqual(400)
  expect(await upsertTarget(a.h, { kcal: 100, protein_g: 150 }), 'kcal target 100').toBeGreaterThanOrEqual(400)

  expect(psql(`select count(*) from public.food_entry where owner = '${a.id}'`)).toBe('1')
  expect(psql(`select count(*) from public.custom_food where owner = '${a.id}'`)).toBe('1')
  expect(psql(`select kcal || ':' || protein_g from public.nutrition_target where owner = '${a.id}'`), 'target unchanged').toBe('2200:150')
}, 60_000)

test('food entries, custom foods and targets are private to their owner', async () => {
  const a = await signUp('food-private')
  expect(await post(a.h, 'food_entry', ENTRY)).toBe(201)
  expect(await post(a.h, 'custom_food', CUSTOM)).toBe(201)
  expect(await post(a.h, 'nutrition_target', { kcal: 2500, protein_g: 160 })).toBe(201)

  const b = await signUp('food-stranger')
  for (const table of TABLES) expect(await read(b.h, table, 'owner'), `stranger sees no ${table}`).toEqual([])
  const changes: [string, object][] = [
    ['food_entry', { grams: 999, name: 'hacked' }],
    ['custom_food', { kcal_100g: 1, name: 'hacked' }],
    ['nutrition_target', { kcal: 9000, protein_g: 1 }],
  ]
  for (const [table, patch] of changes) {
    await fetch(`${rest}/${table}?owner=eq.${a.id}`, { method: 'PATCH', headers: b.h, body: JSON.stringify(patch) })
    await fetch(`${rest}/${table}?owner=eq.${a.id}`, { method: 'DELETE', headers: b.h })
  }
  expect(psql(`select grams || ':' || name from public.food_entry where owner = '${a.id}'`), "stranger's update and delete changed nothing").toBe('50:Protein shake')
  expect(psql(`select kcal_100g || ':' || name from public.custom_food where owner = '${a.id}'`)).toBe('400:Protein shake')
  expect(psql(`select kcal || ':' || protein_g from public.nutrition_target where owner = '${a.id}'`)).toBe('2500:160')

  const anonRows: Record<string, object> = {
    food_entry: { ...ENTRY, owner: a.id },
    custom_food: { ...CUSTOM, owner: a.id },
    // b has no target yet, so only the missing grant (not the primary key) can refuse it.
    nutrition_target: { owner: b.id, kcal: 2500, protein_g: 160 },
  }
  for (const table of TABLES) {
    expect((await fetch(`${rest}/${table}?select=owner`, { headers: anon })).status, `anon select ${table} refused`).toBeGreaterThanOrEqual(400)
    expect(await post(anon, table, anonRows[table]), `anon insert ${table} refused`).toBeGreaterThanOrEqual(400)
  }
}, 60_000)
