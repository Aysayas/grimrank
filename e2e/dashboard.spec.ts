import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
// Catalogue names are Ascend's exact names (the copied list spells it "Overhead press").
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('dashboard'))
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

const picker = (page: Page) => page.getByTestId('quest-picker')
const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

// Bench 60 x 8 twice, OHP 40 x 5 once, then finish.
async function firstQuest(page: Page) {
  await page.goto('/status')
  await picker(page).getByRole('radio', { name: 'Push A', exact: true }).check()
  await picker(page).getByRole('button', { name: 'Start quest' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await logSet(page, BENCH, '60', '8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await logSet(page, OHP, '40', '5')
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(/\/history\?id=[^&]+$/)
}

async function openDashboard(page: Page) {
  await page.goto('/status')
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByTestId('dashboard')).toBeVisible()
}

const figure = (page: Page) => page.getByTestId('ranked-figure')
const stats = (page: Page) => page.getByTestId('body-stat')
const bars = (page: Page) => page.getByTestId('volume-chart').locator('rect[data-week]')
const points = (page: Page) => page.getByTestId('lift-chart').locator('circle[data-day]')

test('new lifter sees an empty ranked figure, zero stats and empty charts', async ({ page }) => {
  await signUp(page)
  await openDashboard(page)

  await expect(figure(page).locator('[data-view="front"]')).toBeVisible()
  await expect(figure(page).locator('[data-view="back"]')).toBeVisible()
  await expect(figure(page).locator('[data-muscle]')).toHaveCount(0)

  await expect(stats(page)).toHaveCount(18)
  await expect(stats(page).first()).toHaveText('Chest — 0 sets · 0 this week')
  for (const row of await stats(page).all()) await expect(row).toHaveText(/ — 0 sets · 0 this week$/)

  await expect(bars(page)).toHaveCount(8)
  for (const bar of await bars(page).all()) await expect(bar).toHaveAttribute('data-volume', '0')
  await expect(page.getByText('Log a weighted set to see progress.', { exact: true })).toBeVisible()
})

test('a finished session lights the figure in tier colours and fills the charts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await signUp(page)
  await makeRoutine(page, 'Push A', [BENCH, OHP])
  await firstQuest(page)
  await openDashboard(page)

  const chest = figure(page).locator('[data-view="front"] [data-muscle="chest"]')
  await expect(chest).toHaveAttribute('data-tier', 'F')
  await expect(chest).toHaveAttribute('data-color', '#8d96a6')
  await expect(figure(page).locator('[data-view="back"] [data-muscle="triceps"]')).toHaveCount(1)

  await expect(stats(page).filter({ hasText: /^Chest / })).toHaveText('Chest F 2 sets · 2 this week')

  await expect(bars(page)).toHaveCount(8)
  await expect(bars(page).last()).toHaveAttribute('data-volume', '1160')

  const lift = page.getByLabel('Lift')
  await expect(lift.locator('option:checked')).toHaveText(BENCH)
  await expect(points(page)).toHaveCount(1)
  await expect(points(page)).toHaveAttribute('data-kg', '60')

  const fig = await figure(page).boundingBox()
  const charts = await page.getByTestId('volume-chart').boundingBox()
  expect(fig && charts, 'figure and charts laid out').toBeTruthy()
  expect(fig!.x + fig!.width).toBeLessThanOrEqual(charts!.x)

  await lift.selectOption({ label: OHP })
  await expect(points(page)).toHaveCount(1)
  await expect(points(page)).toHaveAttribute('data-kg', '40')
})
