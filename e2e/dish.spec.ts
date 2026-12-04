import { expect, test, type Page } from '@playwright/test'
import { dishPer100g } from '../web/src/food.ts'
import { PH_FOODS } from '../web/src/ph-foods.ts'

const PASSWORD = 'correct-horse-1'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('dish'))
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
const builder = (page: Page) => page.getByTestId('dish-builder')
const ingredients = (page: Page) => page.getByTestId('dish-ingredient')
const per100 = (n: { kcal: number; protein: number }) => `${n.kcal} kcal, ${n.protein} g protein per 100 g`

async function search(page: Page, q: string) {
  await page.getByLabel('Search foods').fill(q)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
}

// Searches a Filipino staple by its exact name and adds it to the open dish with the given grams.
async function addToDish(page: Page, name: string, grams: string) {
  await search(page, name.toLowerCase())
  const result = results(page).filter({ has: page.getByText(name, { exact: true }) })
  await expect(result).toHaveCount(1)
  await result.getByLabel('Grams').fill(grams)
  await result.getByRole('button', { name: 'Add to dish' }).click()
}

const ph = (name: string) => {
  const f = PH_FOODS.find((p) => p.name === name)
  expect(f, `${name} is on the Filipino list`).toBeTruthy()
  return f!
}
const ing = (name: string, grams: number) => {
  const f = ph(name)
  return { name, source: 'ph', ref: String(f.usda.fdcId), grams, kcal_100g: f.kcal_100g, protein_100g: f.protein_100g }
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/food/search**', (route) => route.fulfill(json([])))
})

test('lifter builds a dish from searched foods and sees its per 100 g values update', async ({ page }) => {
  await signUp(page)
  await openFood(page)

  await search(page, 'kanin')
  await expect(results(page)).not.toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add to dish' }), 'no Add to dish before the builder opens').toHaveCount(0)

  await page.getByRole('button', { name: 'Create dish' }).click()
  await expect(builder(page)).toBeVisible()
  await expect(builder(page).getByText('Add ingredients from search.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save dish' })).toBeDisabled()

  await addToDish(page, 'Kanin', '200')
  await addToDish(page, 'Itlog', '100')
  await expect(ingredients(page)).toHaveCount(2)
  await expect(ingredients(page).filter({ hasText: 'Kanin' })).toContainText('200')
  await expect(ingredients(page).filter({ hasText: 'Itlog' })).toContainText('100')
  await expect(page.getByText('Add ingredients from search.', { exact: true })).toHaveCount(0)
  await expect(page.getByTestId('dish-per-100g')).toHaveText(per100(dishPer100g([ing('Kanin', 200), ing('Itlog', 100)])!))

  await ingredients(page).filter({ hasText: 'Itlog' }).getByRole('button', { name: 'Remove' }).click()
  await expect(ingredients(page)).toHaveCount(1)
  await expect(ingredients(page)).toContainText('Kanin')
  await expect(page.getByTestId('dish-per-100g')).toHaveText(per100(dishPer100g([ing('Kanin', 200)])!))
})

test('a saved dish is found in search and logged like any other food, and a cancelled dish is not saved', async ({ page }) => {
  const dish = dishPer100g([ing('Kanin', 200), ing('Itlog', 100)])!

  await signUp(page)
  await openFood(page)
  await page.getByRole('button', { name: 'Create dish' }).click()
  await addToDish(page, 'Kanin', '200')
  await addToDish(page, 'Itlog', '100')
  await ingredients(page).filter({ hasText: 'Itlog' }).getByRole('button', { name: 'Remove' }).click()
  await expect(ingredients(page)).toHaveCount(1)
  await addToDish(page, 'Itlog', '100')
  await expect(ingredients(page)).toHaveCount(2)

  await page.getByLabel('Dish name').fill('Kanin at itlog')
  await page.getByRole('button', { name: 'Save dish' }).click()
  await expect(builder(page)).toHaveCount(0)

  await search(page, 'kanin at')
  const saved = results(page).filter({ hasText: 'Kanin at itlog' })
  await expect(saved).toHaveCount(1)
  await expect(results(page)).toHaveCount(1)
  await expect(saved).toHaveAttribute('data-source', 'custom')
  await expect(saved).toContainText(per100(dish))
  await saved.getByLabel('Grams').fill('150')
  await saved.getByLabel('Meal').selectOption({ label: 'Lunch' })
  await saved.getByRole('button', { name: 'Add', exact: true }).click()
  const entry = page.getByTestId('food-entry').filter({ hasText: 'Kanin at itlog' })
  await expect(entry).toHaveCount(1)
  await expect(entry).toHaveAttribute('data-source', 'custom')
  await expect(entry).toHaveAttribute('data-kcal', String(Math.round(dish.kcal * 1.5)))
  await expect(page.locator('[data-testid="food-meal"][data-meal="lunch"]')).toContainText('Kanin at itlog')

  await page.reload()
  await expect(page.getByTestId('food')).toBeVisible()
  await search(page, 'kanin at')
  await expect(results(page).filter({ hasText: 'Kanin at itlog' })).toHaveAttribute('data-source', 'custom')

  await page.getByRole('button', { name: 'Create dish' }).click()
  await addToDish(page, 'Kanin', '150')
  await page.getByLabel('Dish name').fill('Cancelled bowl')
  await page.getByRole('button', { name: 'Cancel dish' }).click()
  await expect(builder(page)).toHaveCount(0)
  await search(page, 'cancelled bowl')
  await expect(page.locator('[data-testid="food-result"][data-source="custom"]')).toHaveCount(0)
})
