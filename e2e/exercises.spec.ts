import { expect, test, type Page } from '@playwright/test'
import { FORM_STEPS } from '../web/src/form-steps.ts'

const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('exercises'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

// Signed in, on /exercises via Status, then opens Bench Press's guide from a "bench" search.
async function openBenchGuide(page: Page) {
  await signUp(page)
  await page.getByRole('link', { name: 'Exercises', exact: true }).click()
  await expect(page).toHaveURL(/\/exercises$/)
  await page.getByLabel('Search exercises').fill('bench')
  await page.getByRole('link', { name: BENCH, exact: true }).click()
  await expect(page).toHaveURL(/\/exercises\?id=/)
  await expect(page.getByRole('heading', { name: BENCH, exact: true })).toBeVisible()
}

const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

test('exercise library lists and searches the catalogue', async ({ page, browser, baseURL }) => {
  await signUp(page)
  await page.getByRole('link', { name: 'Exercises', exact: true }).click()
  await expect(page).toHaveURL(/\/exercises$/)
  await expect(page.getByRole('heading', { name: 'EXERCISES' })).toBeVisible()

  await page.getByLabel('Search exercises').fill('bench')
  await expect(page.getByRole('link', { name: BENCH, exact: true })).toBeVisible()
  const names = await page.getByRole('listitem').allTextContents()
  expect(names.length).toBeGreaterThan(0)
  for (const n of names) expect(n.toLowerCase()).toContain('bench')

  const visitor = await (await browser.newContext({ baseURL })).newPage()
  await visitor.goto('/exercises')
  await expect(visitor).toHaveURL(/\/sign-in$/)
})

test('form guide glows the worked muscles on the orc', async ({ page }) => {
  await openBenchGuide(page)
  for (const view of ['front', 'back']) {
    const base = page.getByTestId(`orc-${view}`).locator(`img[src*="${view}_base"]`)
    await expect(base).toHaveCount(1)
    await expect.poll(() => base.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0)
    await expect(page.getByTestId(`orc-${view}`).locator(`img[src*="${view}_lines"]`)).toHaveCount(1)
  }

  const masks = page.locator('[data-testid^="orc-"] img[data-muscle]')
  const glowing = await masks.evaluateAll(imgs => imgs.map(i => `${i.getAttribute('data-muscle')}:${i.getAttribute('data-role')}`))
  expect([...new Set(glowing)].sort()).toEqual(['chest:direct', 'front_delts:indirect', 'triceps:indirect'])

  const muscles = await page.getByTestId('guide-muscles').getByRole('listitem').allTextContents()
  expect(muscles.map(m => m.trim()).sort()).toEqual(['Chest · direct', 'Front delts · indirect', 'Triceps · indirect'])
})

test('form guide shows how-to steps', async ({ page }) => {
  const steps = FORM_STEPS.horizontal_press ?? []
  expect(steps.length).toBeGreaterThanOrEqual(3)
  expect(steps.length).toBeLessThanOrEqual(5)
  await openBenchGuide(page)
  const list = page.getByTestId('form-steps')
  await expect(list).toHaveJSProperty('tagName', 'OL')
  await expect(list.getByRole('listitem')).toHaveText(steps)

  await page.getByRole('link', { name: 'All exercises' }).click()
  await expect(page).toHaveURL(/\/exercises$/)
  await expect(page.getByRole('heading', { name: 'EXERCISES' })).toBeVisible()
})

test('workout cards link to the form guide', async ({ page }) => {
  await signUp(page)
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

  await card(page, BENCH).getByRole('link', { name: 'Form guide' }).click()
  await expect(page).toHaveURL(/\/exercises\?id=/)
  await expect(page.getByRole('heading', { name: BENCH, exact: true })).toBeVisible()
})
