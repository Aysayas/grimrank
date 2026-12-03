import { expect, test, type Page } from '@playwright/test'

// Helpers copied from e2e/progress.spec.ts. DEMO_SKIP_OHP=1 leaves the quest incomplete, so the demo must fail.
const SKIP_OHP = process.env.DEMO_SKIP_OHP === '1'
const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const OHP = 'Overhead press'

const picker = (page: Page) => page.getByTestId('quest-picker')
const ranks = (page: Page) => page.getByTestId('muscle-rank')
const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

test('phase 3 demo: a lifter finishes a quest and sees a muscle rank up, the quest reward and a level-up', async ({ page }) => {
  const email = `demo3-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
  await expect(page.getByText('Level 1', { exact: true })).toBeVisible()
  await expect(ranks(page).first()).toHaveText('Chest —')

  await page.goto('/routines')
  await page.getByRole('button', { name: 'New routine' }).click()
  await page.getByLabel('Routine name').fill('Push A')
  for (const exercise of [BENCH, OHP]) {
    await page.getByLabel('Search exercises').fill(exercise)
    await page.getByRole('button', { name: `Add ${exercise}`, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByTestId('routine').filter({ has: page.getByRole('heading', { name: 'Push A', exact: true }) })).toBeVisible()

  await page.goto('/status')
  await picker(page).getByRole('radio', { name: 'Push A', exact: true }).check()
  await picker(page).getByRole('button', { name: 'Start quest' }).click()
  await expect(page).toHaveURL(/\/workout$/)

  await logSet(page, BENCH, '60', '8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  if (!SKIP_OHP) await logSet(page, OHP, '40', '5')
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(/\/history\?id=[^&]+$/)

  const reward = page.getByTestId('reward')
  await expect(reward.getByText('Quest complete +50 XP', { exact: true })).toBeVisible()
  await expect(reward.getByText('+110 XP', { exact: true })).toBeVisible()
  await expect(reward.getByText('Level up · Level 2', { exact: true })).toBeVisible()
  await expect(reward.getByText('Rank up · Chest F', { exact: true })).toBeVisible()

  await page.goto('/status')
  await expect(page.getByText('Level 2', { exact: true })).toBeVisible()
  await expect(page.getByText('10 / 200 XP', { exact: true })).toBeVisible()
  await expect(ranks(page).first()).toHaveText('Chest F')
})
