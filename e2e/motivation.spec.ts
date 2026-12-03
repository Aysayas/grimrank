import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('motivation'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function makeRoutine(page: Page, name: string, exercises: string[]) {
  await page.goto('/routines')
  await page.getByRole('button', { name: 'New routine' }).click()
  await page.getByLabel('Routine name').fill(name)
  for (const exercise of exercises) {
    await page.getByLabel('Search exercises').fill(exercise)
    await page.getByRole('button', { name: `Add ${exercise}`, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByTestId('routine').filter({ has: page.getByRole('heading', { name, exact: true }) })).toBeVisible()
}

const orc = (page: Page) => page.getByTestId('orc-prompt')
const checkin = (page: Page) => page.getByTestId('weekly-checkin')
const plan = (page: Page) => page.getByTestId('week-plan')

// Fills and saves this week's check-in on Status.
async function saveCheckin(page: Page, energy: string, soreness: string, days: string) {
  const c = checkin(page)
  await c.getByRole('radiogroup', { name: 'Energy' }).getByRole('radio', { name: energy, exact: true }).check()
  await c.getByRole('radiogroup', { name: 'Soreness' }).getByRole('radio', { name: soreness, exact: true }).check()
  await c.getByLabel('Days you plan to train').fill(days)
  await c.getByRole('button', { name: 'Save check-in' }).click()
}

test('status shows the orc prompt and the weekly check-in until it is saved', async ({ page }) => {
  await signUp(page)
  await expect(orc(page)).toHaveAttribute('data-kind', 'first')
  await expect(orc(page)).toContainText('No sets logged yet. Start a quest and wake the orc.')
  await expect(orc(page).getByRole('img', { name: 'Orc', exact: true })).toBeVisible()
  await expect(checkin(page).getByRole('heading', { name: 'Weekly check-in' })).toBeVisible()
  await expect(plan(page)).toHaveCount(0)

  await saveCheckin(page, '3', '2', '3')
  await expect(checkin(page)).toHaveCount(0)
  await expect(plan(page)).toHaveText('This week 0 / 3 days')

  await page.reload()
  await expect(orc(page)).toHaveAttribute('data-kind', 'first')
  await expect(plan(page)).toHaveText('This week 0 / 3 days')
  await expect(checkin(page)).toHaveCount(0)
})

test('finishing a session turns the orc prompt to done and counts the day toward the plan', async ({ page }) => {
  await signUp(page)
  await saveCheckin(page, '3', '2', '3')
  await expect(plan(page)).toHaveText('This week 0 / 3 days')
  await makeRoutine(page, 'Push A', [BENCH])

  await page.goto('/status')
  await page.getByTestId('quest-picker').getByRole('button', { name: 'Start quest' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  const card = page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name: BENCH, exact: true }) })
  await card.getByLabel('Weight (kg)').fill('60')
  await card.getByLabel('Reps').fill('8')
  await card.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(/\/history\?id=[^&]+$/)

  await page.goto('/status')
  await expect(orc(page)).toHaveAttribute('data-kind', 'done')
  await expect(orc(page)).toContainText('Trained today. The orc approves.')
  await expect(plan(page)).toHaveText('This week 1 / 3 days')
})
