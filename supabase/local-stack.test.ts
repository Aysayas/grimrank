import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repo = fileURLToPath(new URL('..', import.meta.url))
const MAILPIT = 'http://127.0.0.1:55324'

// Reads the running local stack's URL and anon key at test time; nothing is written to disk.
function localEnv(): Record<string, string> {
  let out = ''
  try { out = execSync('npx supabase status -o env', { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }) } catch { /* stack not running: asserted below */ }
  return Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
}

test('password reset email lands in local mailpit', async () => {
  const env = localEnv()
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const headers = { apikey: env.ANON_KEY, 'Content-Type': 'application/json' }
  const email = `reset-${Date.now()}@example.com`
  const signup = await fetch(`${env.API_URL}/auth/v1/signup`, { method: 'POST', headers, body: JSON.stringify({ email, password: 'local-test-Pa55word!' }) })
  expect(signup.status).toBe(200)
  const recover = await fetch(`${env.API_URL}/auth/v1/recover`, { method: 'POST', headers, body: JSON.stringify({ email }) })
  expect(recover.status).toBe(200)
  let subjects: string[] = []
  for (let i = 0; i < 20 && subjects.length === 0; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    subjects = ((await r.json()) as { messages: { Subject: string }[] }).messages.map(m => m.Subject)
    if (subjects.length === 0) await new Promise(res => setTimeout(res, 500))
  }
  expect(subjects.some(s => /reset/i.test(s))).toBe(true)
}, 60_000)

test('anon can call keep_alive and gets 1', async () => {
  const env = localEnv()
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const r = await fetch(`${env.API_URL}/rest/v1/rpc/keep_alive`, {
    method: 'POST',
    headers: { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, 'Content-Type': 'application/json' },
    body: '{}',
  })
  expect(r.status).toBe(200)
  expect((await r.text()).trim()).toBe('1')
  // anon must not be able to select from any table in public
  const sql = "select count(*) from pg_tables where schemaname = 'public' and has_table_privilege('anon', format('%I.%I', schemaname, tablename), 'select')"
  const exposed = execSync(`docker exec supabase_db_grimrank psql -U postgres -tAc "${sql}"`, { encoding: 'utf8' }).trim()
  expect(exposed).toBe('0')
}, 60_000)
