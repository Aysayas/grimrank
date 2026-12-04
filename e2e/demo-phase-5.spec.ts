import { expect, test, type Locator, type Page } from '@playwright/test'
import { dayTotals } from '../web/src/food'

// Helpers copied from e2e/food.spec.ts and e2e/body.spec.ts. DEMO_SKIP_WORKOUT=1 skips the workout, so the demo must fail.
const SKIP_WORKOUT = process.env.DEMO_SKIP_WORKOUT === '1'
const PASSWORD = 'correct-horse-1'
const NUTELLA = '3017620422003'
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })

const results = (page: Page) => page.getByTestId('food-result')
const entries = (page: Page) => page.getByTestId('food-entry')
const totals = (page: Page) => page.getByTestId('food-totals')

async function openFromStatus(page: Page, name: string, path: RegExp, testId: string) {
  await page.goto('/status')
  await page.getByRole('link', { name, exact: true }).click()
  await expect(page).toHaveURL(path)
  await expect(page.getByTestId(testId)).toBeVisible()
}

async function search(page: Page, q: string) {
  await page.getByLabel('Search foods').fill(q)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
}

async function add(result: Locator, grams: string, mealLabel: string) {
  await result.getByLabel('Grams').fill(grams)
  await result.getByLabel('Meal').selectOption({ label: mealLabel })
  await result.getByRole('button', { name: 'Add' }).click()
}

test('phase 5 demo: log a day of meals (barcode, generic, custom) next to a workout, plus a weigh-in and measurements', async ({ page }) => {
  await page.route('**/api/food/barcode/**', (route) => {
    const code = new URL(route.request().url()).pathname.split('/').pop()
    return route.fulfill(code === NUTELLA
      ? json({ source: 'off', ref: NUTELLA, name: 'Nutella', kcal_100g: 539, protein_100g: 6.3 })
      : json({ error: 'not found' }, 404))
  })
  // Real SR Legacy rows from a FoodData Central search for oats (as in e2e/food.spec.ts).
  await page.route('**/api/food/search**', (route) => route.fulfill(json([
    { source: 'usda', ref: '172666', name: 'Bagels, oat bran', kcal_100g: 255, protein_100g: 10.7 },
    { source: 'usda', ref: '173576', name: 'Oil, oat', kcal_100g: 884, protein_100g: 0 },
  ])))

  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(`demo5-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)

  if (!SKIP_WORKOUT) {
    await page.goto('/routines')
    await page.getByRole('button', { name: 'Start empty workout' }).click()
    await expect(page).toHaveURL(/\/workout$/)
    await page.getByRole('button', { name: 'Finish workout' }).click()
    await expect(page).toHaveURL(/\/history\?id=[^&]+$/)
  }

  await openFromStatus(page, 'Food', /\/food$/, 'food')
  await page.getByLabel('Calorie target (kcal)').fill('2500')
  await page.getByLabel('Protein target (g)').fill('160')
  await page.getByRole('button', { name: 'Save targets' }).click()
  await expect(totals(page)).toContainText('0 / 2500 kcal')

  await page.getByLabel('Barcode').fill(NUTELLA)
  await page.getByRole('button', { name: 'Look up', exact: true }).click()
  await expect(results(page)).toHaveCount(1)
  await add(results(page), '30', 'Breakfast')
  await expect(entries(page)).toHaveCount(1)

  await search(page, 'oats')
  const bagel = results(page).filter({ hasText: 'Bagels, oat bran' })
  await expect(bagel).toHaveCount(1)
  await add(bagel, '80', 'Lunch')
  await expect(entries(page)).toHaveCount(2)

  await page.getByLabel('Food name').fill('Protein shake')
  await page.getByLabel('kcal per 100 g').fill('400')
  await page.getByLabel('Protein per 100 g').fill('80')
  await page.getByRole('button', { name: 'Save custom food' }).click()
  await search(page, 'protein shake')
  const shake = results(page).filter({ hasText: 'Protein shake' })
  await expect(shake).toHaveCount(1)
  await add(shake, '50', 'Snacks')
  await expect(entries(page)).toHaveCount(3)

  for (const source of ['off', 'usda', 'custom']) await expect(entries(page).and(page.locator(`[data-source="${source}"]`))).toHaveCount(1)
  // Expected totals use the Food screen's own rounding (dayTotals), in the order the entries were logged.
  const day = dayTotals([
    { meal: 'breakfast', grams: 30, kcal_100g: 539, protein_100g: 6.3 },
    { meal: 'lunch', grams: 80, kcal_100g: 255, protein_100g: 10.7 },
    { meal: 'snack', grams: 50, kcal_100g: 400, protein_100g: 80 },
  ])
  await expect(totals(page)).toContainText(`${day.kcal} / 2500 kcal`)
  await expect(totals(page)).toContainText(`${day.protein} / 160 g protein`)
  const workout = page.getByTestId('food-day-workout')
  await expect(workout).toHaveCount(1)
  await expect(workout.getByRole('link', { name: 'Workout logged' })).toHaveAttribute('href', /\/history\?id=/)

  await openFromStatus(page, 'Body', /\/body$/, 'body')
  for (const [label, value] of Object.entries({ 'Weight (kg)': '80.5', 'Waist (cm)': '85', 'Chest (cm)': '100' })) {
    await page.getByLabel(label, { exact: true }).fill(value)
  }
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByTestId('body-entry')).toHaveCount(1)
  await expect(page.getByTestId('body-entry')).toContainText('80.5 kg')
  const weightPoints = page.getByTestId('weight-chart').locator('circle[data-day]')
  await expect(weightPoints).toHaveCount(1)
  await expect(weightPoints).toHaveAttribute('data-kg', '80.5')
  await expect(page.getByLabel('Measurement').locator('option:checked')).toHaveText('Waist')
  const measurePoints = page.getByTestId('measure-chart').locator('circle[data-day]')
  await expect(measurePoints).toHaveCount(1)
  await expect(measurePoints).toHaveAttribute('data-cm', '85')
})
