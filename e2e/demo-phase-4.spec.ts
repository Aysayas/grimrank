import { expect, test, type Page } from '@playwright/test'
import { tierColor } from '../web/src/tiers'

// Helpers copied from e2e/dashboard.spec.ts. DEMO_SKIP_FINISH=1 leaves the workout unfinished, so the demo must fail.
const SKIP_FINISH = process.env.DEMO_SKIP_FINISH === '1'
const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const OHP = 'Overhead press'

const picker = (page: Page) => page.getByTestId('quest-picker')
const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })
const figure = (page: Page) => page.getByTestId('ranked-figure')

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

test("phase 4 demo: the PC dashboard shows the orc glowing in each muscle's tier colour, with charts", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const email = `demo4-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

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
  await expect(page.getByTestId('routine').filter({ has: page.getByRole('heading', { name: 'Push A', exact: true }) })).toBeVisible()

  await page.goto('/status')
  await picker(page).getByRole('radio', { name: 'Push A', exact: true }).check()
  await picker(page).getByRole('button', { name: 'Start quest' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await logSet(page, BENCH, '60', '8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await logSet(page, OHP, '40', '5')
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  if (!SKIP_FINISH) {
    await page.getByRole('button', { name: 'Finish workout' }).click()
    await expect(page).toHaveURL(/\/history\?id=[^&]+$/)
  }

  await page.goto('/status')
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByTestId('dashboard')).toBeVisible()

  await expect(figure(page).locator('[data-view="front"]')).toBeVisible()
  await expect(figure(page).locator('[data-view="back"]')).toBeVisible()
  const chest = figure(page).locator('[data-view="front"] [data-muscle="chest"]')
  await expect(chest).toHaveAttribute('data-tier', 'F')
  await expect(chest).toHaveAttribute('data-color', '#8d96a6')
  await expect(figure(page).locator('[data-view="back"] [data-muscle="triceps"]')).toHaveCount(1)

  // Every lit layer is tagged and really drawn in its tier colour.
  for (const layer of await figure(page).locator('[data-muscle]').all()) {
    const color = tierColor(await layer.getAttribute('data-tier'))
    expect(color, 'layer tier has a colour').toBeTruthy()
    await expect(layer).toHaveAttribute('data-color', color!)
    await expect(layer).toHaveCSS('background-color', rgb(color!))
  }

  await expect(page.getByTestId('body-stat').filter({ hasText: /^Chest / })).toHaveText('Chest F 2 sets · 2 this week')

  const lastBar = page.getByTestId('volume-chart').locator('rect[data-week]').last()
  await expect(lastBar).toHaveAttribute('data-volume', '1160')
  await expect(lastBar).toHaveAttribute('data-sets', '3')

  await expect(page.getByLabel('Lift').locator('option:checked')).toHaveText(BENCH)
  const points = page.getByTestId('lift-chart').locator('circle[data-day]')
  await expect(points).toHaveCount(1)
  await expect(points).toHaveAttribute('data-kg', '60')

  const fig = await figure(page).boundingBox()
  const charts = await page.getByTestId('volume-chart').boundingBox()
  expect(fig && charts, 'figure and charts laid out').toBeTruthy()
  expect(fig!.x + fig!.width).toBeLessThanOrEqual(charts!.x)
})
