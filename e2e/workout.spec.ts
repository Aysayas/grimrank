import { execSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
// Catalogue names are Ascend's exact names (the copied list spells it "Overhead press").
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

// Signs up, creates "Push A" (Bench Press, Overhead press) and starts it, landing on /workout.
async function startPushA(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('workout'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
  await page.goto('/routines')
  await page.getByRole('button', { name: 'New routine' }).click()
  await page.getByLabel('Routine name').fill('Push A')
  for (const exercise of [BENCH, OHP]) {
    await page.getByLabel('Search exercises').fill(exercise)
    await page.getByRole('button', { name: `Add ${exercise}`, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Save routine' }).click()
  const routine = page.getByTestId('routine').filter({ has: page.getByRole('heading', { name: 'Push A', exact: true }) })
  await routine.getByRole('button', { name: 'Start' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await expect(card(page, BENCH)).toBeVisible()
  await expect(card(page, OHP)).toBeVisible()
}

const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

const sets = (page: Page, name: string) => card(page, name).getByTestId('sets').getByRole('listitem')

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

// Reads the running local stack's URL and anon key at test time; nothing is written to disk.
function localEnv(): Record<string, string> {
  const out = execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 })
  return Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
}

// The signed-in page's own access token, read from supabase-js's localStorage session.
const accessToken = (page: Page) => page.evaluate(() => {
  const key = Object.keys(localStorage).find(k => k.startsWith('sb-') && k.endsWith('-auth-token'))
  return key ? (JSON.parse(localStorage.getItem(key)!) as { access_token: string }).access_token : ''
})

test('log sets fast on the active session', async ({ page }) => {
  await startPushA(page)

  await logSet(page, BENCH, '60', '8')
  await expect(sets(page, BENCH)).toHaveText(['1 · 60 kg × 8'])
  // Fields keep their values, so the next identical set is one tap.
  await expect(card(page, BENCH).getByLabel('Weight (kg)')).toHaveValue('60')
  await expect(card(page, BENCH).getByLabel('Reps')).toHaveValue('8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await expect(sets(page, BENCH)).toHaveText(['1 · 60 kg × 8', '2 · 60 kg × 8'])
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')

  await page.reload()
  await expect(sets(page, BENCH)).toHaveText(['1 · 60 kg × 8', '2 · 60 kg × 8'])
  await expect(sets(page, OHP)).toHaveCount(0)
})

test('rest timer counts down per exercise with sound and visual cue', async ({ page }) => {
  // Stub AudioContext: count oscillator starts as beeps.
  await page.addInitScript(() => {
    const w = window as unknown as { __beeps: number; AudioContext: unknown }
    w.__beeps = 0
    const param = { value: 0, setValueAtTime() { return this }, linearRampToValueAtTime() { return this }, exponentialRampToValueAtTime() { return this } }
    class FakeAudioContext {
      currentTime = 0
      state = 'running'
      destination = {}
      createOscillator() {
        return { type: 'sine', frequency: { ...param }, connect(n: unknown) { return n }, disconnect() {}, start() { w.__beeps++ }, stop() {}, addEventListener() {}, onended: null }
      }
      createGain() { return { gain: { ...param }, connect(n: unknown) { return n }, disconnect() {} } }
      resume() { return Promise.resolve() }
      close() { return Promise.resolve() }
    }
    w.AudioContext = FakeAudioContext
  })
  await page.clock.install()
  await startPushA(page)

  await logSet(page, BENCH, '60', '8')
  await expect(card(page, BENCH).getByTestId('rest-timer')).toHaveText('Rest 1:30')
  await expect(card(page, OHP).getByTestId('rest-timer')).toHaveCount(0)

  await page.clock.runFor(90_000)
  await expect(card(page, BENCH)).toContainText('Rest done')
  expect(await page.evaluate(() => (window as unknown as { __beeps: number }).__beeps)).toBe(1)
  await expect(card(page, OHP).getByTestId('rest-timer')).toHaveCount(0)
  await expect(card(page, OHP)).not.toContainText('Rest done')
})

test('rest time is set per exercise and kept', async ({ page }) => {
  await startPushA(page)
  await expect(card(page, BENCH).getByLabel('Rest (s)')).toHaveValue('90')
  await expect(card(page, OHP).getByLabel('Rest (s)')).toHaveValue('90')

  await card(page, OHP).getByLabel('Rest (s)').fill('60')
  await logSet(page, OHP, '40', '10')
  await expect(card(page, OHP).getByTestId('rest-timer')).toHaveText('Rest 1:00')
  await logSet(page, BENCH, '60', '8')
  await expect(card(page, BENCH).getByTestId('rest-timer')).toHaveText('Rest 1:30')
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')

  await page.reload()
  await expect(card(page, OHP).getByLabel('Rest (s)')).toHaveValue('60')
  await expect(card(page, BENCH).getByLabel('Rest (s)')).toHaveValue('90')
})

test('sets logged offline sync when back online', async ({ page, context }) => {
  await startPushA(page)
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')

  await context.setOffline(true)
  await logSet(page, BENCH, '60', '8')
  await logSet(page, BENCH, '62.5', '6')
  await expect(sets(page, BENCH)).toHaveText(['1 · 60 kg × 8', '2 · 62.5 kg × 6'])
  await expect(page.getByTestId('sync-status')).toHaveText('Offline · 2 sets to sync')

  await context.setOffline(false)
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await expect(sets(page, BENCH)).toHaveText(['1 · 60 kg × 8', '2 · 62.5 kg × 6'])

  const env = localEnv()
  const r = await fetch(`${env.API_URL}/rest/v1/session_set?select=id,set_number,weight_kg,reps&order=set_number`, {
    headers: { apikey: env.ANON_KEY, Authorization: `Bearer ${await accessToken(page)}` },
  })
  expect(r.status).toBe(200)
  const rows = (await r.json()) as { id: string; set_number: number; weight_kg: number; reps: number }[]
  expect(rows.map(({ set_number, weight_kg, reps }) => ({ set_number, weight_kg, reps }))).toEqual([
    { set_number: 1, weight_kg: 60, reps: 8 },
    { set_number: 2, weight_kg: 62.5, reps: 6 },
  ])
  expect(new Set(rows.map(x => x.id)).size).toBe(2)
})
