import { expect, test, type Locator, type Page } from '@playwright/test'
import { PH_FOODS } from '../web/src/ph-foods.ts'

const PASSWORD = 'correct-horse-1'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
const CREDIT = 'Food data: Open Food Facts (ODbL), USDA FoodData Central.'
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('food'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function openFood(page: Page) {
  await page.goto('/status')
  await page.getByRole('link', { name: 'Food', exact: true }).click()
  await expect(page).toHaveURL(/\/food$/)
  await expect(page.getByTestId('food')).toBeVisible()
}

const results = (page: Page) => page.getByTestId('food-result')
const entries = (page: Page) => page.getByTestId('food-entry')
const totals = (page: Page) => page.getByTestId('food-totals')
const meal = (page: Page, key: string) => page.locator(`[data-testid="food-meal"][data-meal="${key}"]`)

async function search(page: Page, q: string) {
  await page.getByLabel('Search foods').fill(q)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
}

async function lookUp(page: Page, code: string) {
  await page.getByLabel('Barcode').fill(code)
  await page.getByRole('button', { name: 'Look up', exact: true }).click()
}

// Fills Grams and Meal on one result and adds it.
async function add(result: Locator, grams: string, mealLabel: string) {
  await result.getByLabel('Grams').fill(grams)
  await result.getByLabel('Meal').selectOption({ label: mealLabel })
  await result.getByRole('button', { name: 'Add' }).click()
}

const round1 = (n: number) => Math.round(n * 10) / 10

test('new lifter sets targets, logs a custom food and a filipino staple, and sees the day next to a workout', async ({ page }) => {
  await page.route('**/api/food/search**', (route) => route.fulfill(json([])))
  const kanin = PH_FOODS.find((f) => f.name === 'Kanin')
  expect(kanin, 'Kanin is on the Filipino list').toBeTruthy()

  await signUp(page)
  await openFood(page)
  await expect(page.getByText('No food logged this day.', { exact: true })).toBeVisible()
  await expect(page.getByText('Set targets to compare.', { exact: true })).toBeVisible()
  await expect(page.getByText('No workout this day.', { exact: true })).toBeVisible()
  await expect(page.getByTestId('food-day-workout')).toHaveCount(0)

  await page.getByLabel('Calorie target (kcal)').fill('2500')
  await page.getByLabel('Protein target (g)').fill('160')
  await page.getByRole('button', { name: 'Save targets' }).click()
  await expect(totals(page)).toContainText('0 / 2500 kcal')
  await expect(totals(page)).toContainText('0 / 160 g protein')
  await expect(page.getByText('Set targets to compare.', { exact: true })).toHaveCount(0)

  await page.getByLabel('Food name').fill('Protein shake')
  await page.getByLabel('kcal per 100 g').fill('400')
  await page.getByLabel('Protein per 100 g').fill('80')
  await page.getByRole('button', { name: 'Save custom food' }).click()

  await search(page, 'protein shake')
  const shake = results(page).filter({ hasText: 'Protein shake' })
  await expect(shake).toHaveCount(1)
  await expect(shake).toHaveAttribute('data-source', 'custom')
  await expect(shake).toContainText('Custom')
  await expect(shake.getByLabel('Grams')).toHaveValue('100')
  await expect(shake.getByLabel('Meal').locator('option').first()).toHaveText('Breakfast')
  await add(shake, '50', 'Lunch')
  await expect(entries(page)).toHaveCount(1)

  await search(page, 'kanin')
  const rice = results(page).filter({ hasText: 'Kanin' })
  await expect(rice).toHaveCount(1)
  await expect(rice).toHaveAttribute('data-source', 'ph')
  await add(rice, '200', 'Dinner')
  await expect(entries(page)).toHaveCount(2)

  const shakeEntry = entries(page).filter({ hasText: 'Protein shake' })
  await expect(shakeEntry).toHaveAttribute('data-source', 'custom')
  await expect(shakeEntry).toHaveAttribute('data-kcal', '200')
  await expect(shakeEntry).toHaveAttribute('data-protein', '40')
  await expect(shakeEntry).toContainText('50 g')
  await expect(shakeEntry).toContainText('Custom')
  const kaninEntry = entries(page).filter({ hasText: 'Kanin' })
  await expect(kaninEntry).toHaveAttribute('data-source', 'ph')
  await expect(kaninEntry).toContainText('200 g')
  await expect(kaninEntry).toContainText('Filipino list (USDA)')
  await expect(page.getByText('No food logged this day.', { exact: true })).toHaveCount(0)

  await expect(meal(page, 'lunch')).toContainText('Lunch')
  await expect(meal(page, 'lunch')).toContainText('200 kcal')
  await expect(totals(page)).toContainText(`${Math.round(200 + 2 * kanin!.kcal_100g)} / 2500 kcal`)
  await expect(totals(page)).toContainText(`${round1(40 + 2 * kanin!.protein_100g)} / 160 g protein`)

  await shakeEntry.getByRole('button', { name: 'Remove' }).click()
  await expect(entries(page)).toHaveCount(1)
  await expect(totals(page)).toContainText(`${Math.round(2 * kanin!.kcal_100g)} / 2500 kcal`)
  await expect(totals(page)).toContainText(`${round1(2 * kanin!.protein_100g)} / 160 g protein`)

  await page.goto('/routines')
  await page.getByRole('button', { name: 'Start empty workout' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(/\/history\?id=[^&]+$/)

  await openFood(page)
  const workout = page.getByTestId('food-day-workout')
  await expect(workout).toHaveCount(1)
  await expect(workout.getByRole('link', { name: 'Workout logged' })).toHaveAttribute('href', /^\/history\?id=[^&]+$/)
  await expect(page.getByText('No workout this day.', { exact: true })).toHaveCount(0)
})

test('barcode and usda lookups log food, a repeat barcode is served from the cache, and an unknown barcode shows empty', async ({ page }) => {
  const NUTELLA = '3017620422003'
  const UNKNOWN = '4800000000017'
  const barcodeRequests: string[] = []
  await page.route('**/api/food/barcode/**', (route) => {
    const code = new URL(route.request().url()).pathname.split('/').pop()!
    barcodeRequests.push(code)
    return route.fulfill(code === NUTELLA
      ? json({ source: 'off', ref: NUTELLA, name: 'Nutella', kcal_100g: 539, protein_100g: 6.3 })
      : json({ error: 'not found' }, 404))
  })
  // Real SR Legacy rows (fdcId, description, nutrients 208/203) from a FoodData Central search for oats.
  await page.route('**/api/food/search**', (route) => route.fulfill(json([
    { source: 'usda', ref: '172666', name: 'Bagels, oat bran', kcal_100g: 255, protein_100g: 10.7 },
    { source: 'usda', ref: '173576', name: 'Oil, oat', kcal_100g: 884, protein_100g: 0 },
  ])))

  await signUp(page)
  await openFood(page)
  await expect(page.getByText(CREDIT, { exact: true })).toBeVisible()

  await lookUp(page, NUTELLA)
  await expect(results(page)).toHaveCount(1)
  await expect(results(page)).toHaveAttribute('data-source', 'off')
  await expect(results(page)).toContainText('Nutella')
  await add(results(page), '30', 'Breakfast')
  const nutella = entries(page).filter({ hasText: 'Nutella' })
  await expect(nutella).toHaveCount(1)
  await expect(nutella).toHaveAttribute('data-source', 'off')
  await expect(nutella).toContainText('Open Food Facts')
  await expect(nutella).toContainText('30 g')
  await expect(meal(page, 'breakfast')).toContainText('162 kcal')
  expect(barcodeRequests).toEqual([NUTELLA])

  await lookUp(page, NUTELLA)
  await expect(results(page)).toHaveCount(1)
  await expect(results(page)).toContainText('Nutella')
  await page.reload()
  await expect(page.getByTestId('food')).toBeVisible()
  await lookUp(page, NUTELLA)
  await expect(results(page)).toHaveCount(1)
  await expect(results(page)).toHaveAttribute('data-source', 'off')
  expect(barcodeRequests, 'repeat lookups served from the cache').toEqual([NUTELLA])

  await lookUp(page, UNKNOWN)
  await expect(page.getByText('No food found for this barcode.', { exact: true })).toBeVisible()
  await expect(results(page)).toHaveCount(0)
  expect(barcodeRequests).toEqual([NUTELLA, UNKNOWN])

  await search(page, 'oats')
  await expect(results(page).filter({ hasText: 'Bagels, oat bran' })).toHaveCount(1)
  const sources = await results(page).evaluateAll((els) => els.map((el) => el.getAttribute('data-source')))
  const phCount = PH_FOODS.filter((f) => f.name.toLowerCase().includes('oats')).length
  expect(sources, 'Filipino matches first, then USDA').toEqual([...Array(phCount).fill('ph'), 'usda', 'usda'])
  const bagel = results(page).filter({ hasText: 'Bagels, oat bran' })
  await add(bagel, '80', 'Snacks')
  const usdaEntry = entries(page).filter({ hasText: 'Bagels, oat bran' })
  await expect(usdaEntry).toHaveAttribute('data-source', 'usda')
  await expect(usdaEntry).toContainText('USDA')
  await expect(usdaEntry).toContainText('80 g')
  await expect(page.getByText(CREDIT, { exact: true })).toBeVisible()
})
