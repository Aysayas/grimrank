import { expect, test, type Page } from '@playwright/test'

// Helpers copied from e2e/history.spec.ts. DEMO_STAY_OFFLINE=1 never reconnects, so the demo must fail.
const STAY_OFFLINE = process.env.DEMO_STAY_OFFLINE === '1'
const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const OHP = 'Overhead press'

const pushA = (page: Page) =>
  page.getByTestId('routine').filter({ has: page.getByRole('heading', { name: 'Push A', exact: true }) })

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

test('phase 2 demo: a lifter logs a full workout from a routine, offline in the middle, and sees the summary and history', async ({ page, context }) => {
  const email = `demo2-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(email)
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

  await pushA(page).getByRole('button', { name: 'Start' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await expect(card(page, BENCH)).toBeVisible()
  await expect(card(page, OHP)).toBeVisible()

  await logSet(page, BENCH, '60', '8')
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')

  await context.setOffline(true)
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await logSet(page, OHP, '40', '5')
  await expect(page.getByTestId('sync-status')).toHaveText('Offline · 2 sets to sync')

  if (!STAY_OFFLINE) await context.setOffline(false)
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(/\/history\?id=[^&]+$/)

  await expect(page.getByText('Volume 1160 kg')).toBeVisible()
  await expect(page.getByText(/^Duration \d+ min$/)).toBeVisible()
  await expect(summaryCard(page, BENCH).getByRole('listitem')).toHaveText(['1 · 60 kg × 8', '2 · 60 kg × 8'])
  await expect(summaryCard(page, OHP).getByRole('listitem')).toHaveText(['1 · 40 kg × 5'])

  await page.goto('/status')
  await page.getByRole('link', { name: 'History', exact: true }).click()
  await expect(page).toHaveURL(/\/history$/)
  const items = page.getByTestId('history-session')
  await expect(items).toHaveCount(1)
  await expect(items.first()).toContainText('Push A')
  await expect(items.first()).toContainText('1160 kg')
})
