import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
// Catalogue names are Ascend's exact names (the copied list spells it "Overhead press").
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

// Signs up and creates "Push A" (Bench Press, Overhead press).
async function signUpWithPushA(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('history'))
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
  await expect(pushA(page)).toBeVisible()
}

const pushA = (page: Page) =>
  page.getByTestId('routine').filter({ has: page.getByRole('heading', { name: 'Push A', exact: true }) })

// Starts "Push A" from /routines, landing on /workout with both cards.
async function startPushA(page: Page) {
  await page.goto('/routines')
  await pushA(page).getByRole('button', { name: 'Start' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await expect(card(page, BENCH)).toBeVisible()
  await expect(card(page, OHP)).toBeVisible()
}

const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

const summaryCard = (page: Page, name: string) =>
  page.getByTestId('summary-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

const SUMMARY_URL = /\/history\?id=[^&]+$/

async function finish(page: Page) {
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(SUMMARY_URL)
}

// First session: Bench 60 x 8 twice, OHP 40 x 5 once (volume 1160 kg).
async function firstSession(page: Page) {
  await startPushA(page)
  await logSet(page, BENCH, '60', '8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await logSet(page, OHP, '40', '5')
  await finish(page)
}

// Second session: Bench 65 x 5, OHP 40 x 5 (volume 525 kg).
async function secondSession(page: Page) {
  await startPushA(page)
  await logSet(page, BENCH, '65', '5')
  await logSet(page, OHP, '40', '5')
  await finish(page)
}

test('finish a workout and see its summary', async ({ page }) => {
  await signUpWithPushA(page)
  await firstSession(page)

  await expect(page.getByRole('heading', { name: /Push A/ })).toBeVisible()
  await expect(page.getByText('Volume 1160 kg')).toBeVisible()
  await expect(page.getByText(/^Duration \d+ min$/)).toBeVisible()
  await expect(summaryCard(page, BENCH).getByRole('listitem')).toHaveText(['1 · 60 kg × 8', '2 · 60 kg × 8'])
  await expect(summaryCard(page, BENCH)).toContainText('960 kg')
  await expect(summaryCard(page, OHP).getByRole('listitem')).toHaveText(['1 · 40 kg × 5'])
  await expect(summaryCard(page, OHP)).toContainText('200 kg')
  await expect(page.getByText('No PRs this time')).toBeVisible()

  await page.goto('/workout')
  await expect(page.getByText('No active workout.')).toBeVisible()
})

test('summary marks a heavier set as a PR', async ({ page }) => {
  await signUpWithPushA(page)
  await firstSession(page)
  await secondSession(page)

  await expect(page.getByText('Volume 525 kg')).toBeVisible()
  await expect(page.getByTestId('prs').getByRole('listitem')).toHaveText(['Bench Press · 65 kg'])
  await expect(page.getByTestId('prs')).not.toContainText(OHP)
  await expect(page.getByText('No PRs this time')).toHaveCount(0)
})

test('history lists finished sessions newest first', async ({ page }) => {
  await signUpWithPushA(page)
  await firstSession(page)
  await secondSession(page)
  // A third session left open must not be listed.
  await startPushA(page)
  await logSet(page, BENCH, '70', '3')
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')

  await page.goto('/status')
  await page.getByRole('link', { name: 'History', exact: true }).click()
  await expect(page).toHaveURL(/\/history$/)
  const items = page.getByTestId('history-session')
  await expect(items).toHaveCount(2)
  await expect(items.nth(0)).toContainText('Push A')
  await expect(items.nth(0)).toContainText('525 kg')
  await expect(items.nth(1)).toContainText('Push A')
  await expect(items.nth(1)).toContainText('1160 kg')

  await items.nth(0).getByRole('link').first().click()
  await expect(page).toHaveURL(SUMMARY_URL)
  await expect(page.getByText('Volume 525 kg')).toBeVisible()
  await expect(summaryCard(page, BENCH).getByRole('listitem')).toHaveText(['1 · 65 kg × 5'])
})

test('finishing waits for unsynced sets', async ({ page, context }) => {
  await signUpWithPushA(page)
  await startPushA(page)
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')

  await context.setOffline(true)
  await logSet(page, BENCH, '60', '8')
  await expect(page.getByTestId('sync-status')).toHaveText('Offline · 1 sets to sync')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page.getByRole('alert')).toHaveText('Sync sets before finishing')
  await expect(page).toHaveURL(/\/workout$/)

  await context.setOffline(false)
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(SUMMARY_URL)
  await expect(summaryCard(page, BENCH).getByRole('listitem')).toHaveText(['1 · 60 kg × 8'])
  await expect(page.getByText('Volume 480 kg')).toBeVisible()
})
