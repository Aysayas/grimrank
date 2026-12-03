import { execSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
// Catalogue names are Ascend's exact names (the copied list spells it "Overhead press").
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('routines'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function openRoutines(page: Page) {
  await page.goto('/status')
  await expect(page.getByRole('link', { name: 'Workouts' })).toBeVisible()
  await page.getByRole('link', { name: 'Workouts' }).click()
  await expect(page).toHaveURL(/\/routines$/)
  await expect(page.getByRole('heading', { name: 'ROUTINES' })).toBeVisible()
}

async function createRoutine(page: Page, name: string, exercises: string[]) {
  await page.getByRole('button', { name: 'New routine' }).click()
  await page.getByLabel('Routine name').fill(name)
  for (const exercise of exercises) {
    await page.getByLabel('Search exercises').fill(exercise)
    await page.getByRole('button', { name: `Add ${exercise}`, exact: true }).click()
  }
  await expect(page.getByTestId('new-routine-exercises').getByRole('listitem')).toHaveText(exercises)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(routine(page, name)).toBeVisible()
}

const routine = (page: Page, name: string) =>
  page.getByTestId('routine').filter({ has: page.getByRole('heading', { name, exact: true }) })

async function expectWorkout(page: Page, exercises: string[]) {
  await expect(page).toHaveURL(/\/workout$/)
  await expect(page.getByRole('heading', { name: 'WORKOUT' })).toBeVisible()
  if (exercises.length === 0) {
    await expect(page.getByText('No exercises yet')).toBeVisible()
  } else {
    await expect(page.getByTestId('session-exercises').getByRole('listitem')).toHaveText(exercises)
  }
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

test('create a routine from exercise templates', async ({ page }) => {
  await signUp(page)
  await openRoutines(page)
  await createRoutine(page, 'Push A', [BENCH, OHP])

  await page.reload()
  await expect(routine(page, 'Push A')).toBeVisible()
  await expect(routine(page, 'Push A').getByRole('listitem')).toHaveText([BENCH, OHP])
})

test('start a workout from a routine or empty in one tap', async ({ page }) => {
  await signUp(page)
  await openRoutines(page)
  await createRoutine(page, 'Push A', [BENCH, OHP])

  await routine(page, 'Push A').getByRole('button', { name: 'Start' }).click()
  await expectWorkout(page, [BENCH, OHP])

  await page.goto('/routines')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await expectWorkout(page, [])
})

test('repeat last workout copies the last session', async ({ page }) => {
  await signUp(page)
  await openRoutines(page)
  await expect(page.getByRole('button', { name: 'Repeat last workout' })).toBeDisabled()

  await createRoutine(page, 'Push A', [BENCH, OHP])
  await routine(page, 'Push A').getByRole('button', { name: 'Start' }).click()
  await expectWorkout(page, [BENCH, OHP])

  await page.goto('/routines')
  await expect(page.getByRole('button', { name: 'Repeat last workout' })).toBeEnabled()
  await page.getByRole('button', { name: 'Repeat last workout' }).click()
  await expectWorkout(page, [BENCH, OHP])
})

test('routines and sessions are private to their owner', async ({ page, browser, baseURL }) => {
  await signUp(page)
  await openRoutines(page)
  await createRoutine(page, 'Push A', [BENCH, OHP])
  await routine(page, 'Push A').getByRole('button', { name: 'Start' }).click()
  await expectWorkout(page, [BENCH, OHP])
  const ownerToken = await accessToken(page)

  const other = await (await browser.newContext({ baseURL })).newPage()
  await signUp(other)
  const otherToken = await accessToken(other)
  expect(ownerToken).toBeTruthy()
  expect(otherToken).toBeTruthy()

  const env = localEnv()
  const rows = async (token: string, table: string) => {
    const r = await fetch(`${env.API_URL}/rest/v1/${table}?select=*`, { headers: { apikey: env.ANON_KEY, Authorization: `Bearer ${token}` } })
    expect(r.status, `${table} readable`).toBe(200)
    return (await r.json()) as unknown[]
  }
  expect(await rows(ownerToken, 'routine')).toHaveLength(1)
  expect(await rows(ownerToken, 'routine_exercise')).toHaveLength(2)
  expect(await rows(ownerToken, 'workout_session')).toHaveLength(1)
  expect(await rows(ownerToken, 'session_exercise')).toHaveLength(2)
  for (const table of ['routine', 'routine_exercise', 'workout_session', 'session_exercise']) {
    expect(await rows(otherToken, table), table).toEqual([])
  }

  await other.goto('/routines')
  await expect(other.getByRole('heading', { name: 'ROUTINES' })).toBeVisible()
  await expect(other.getByTestId('routine')).toHaveCount(0)
  await other.close()

  const visitor = await (await browser.newContext({ baseURL })).newPage()
  for (const path of ['/routines', '/workout']) {
    await visitor.goto(path)
    await expect(visitor).toHaveURL(/\/sign-in$/)
  }
  await visitor.close()
})
