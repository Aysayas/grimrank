import { expect, test, type Locator, type Page, type Response } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })

const DISH = 'Kanin at itlog'
const PLAIN = 'Protein shake'

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('dish-label'))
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

// Saves the dish and returns its custom_food id, read from the custom food list the screen reloads after saving.
async function saveDish(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Create dish' }).click()
  await addToDish(page, 'Kanin', '200')
  await addToDish(page, 'Itlog', '100')
  await page.getByLabel('Dish name').fill(DISH)
  const hasDish = async (r: Response) => ((await r.json()) as { name: string }[]).some((row) => row.name === DISH)
  const reload = page.waitForResponse(async (r) => r.url().includes('/rest/v1/custom_food') && r.request().method() === 'GET' && (await hasDish(r)))
  await page.getByRole('button', { name: 'Save dish' }).click()
  await expect(page.getByTestId('dish-builder')).toHaveCount(0)
  const rows = (await (await reload).json()) as { id: string; name: string }[]
  const id = rows.find((r) => r.name === DISH)?.id
  expect(id, 'the saved dish is in the custom food list').toBeTruthy()
  return id!
}

async function savePlain(page: Page) {
  await page.getByLabel('Food name').fill(PLAIN)
  await page.getByLabel('kcal per 100 g').fill('400')
  await page.getByLabel('Protein per 100 g').fill('80')
  await page.getByRole('button', { name: 'Save custom food' }).click()
}

async function findResult(page: Page, name: string): Promise<Locator> {
  await search(page, name.toLowerCase())
  const result = results(page).filter({ hasText: name })
  await expect(result).toHaveCount(1)
  await expect(result).toHaveAttribute('data-source', 'custom')
  return result
}

async function log(result: Locator, grams: string, mealLabel: string) {
  await result.getByLabel('Grams').fill(grams)
  await result.getByLabel('Meal').selectOption({ label: mealLabel })
  await result.getByRole('button', { name: 'Add', exact: true }).click()
}

async function expectLabel(item: Locator, label: 'Dish' | 'Custom') {
  await expect(item).toHaveCount(1)
  await expect(item).toHaveAttribute('data-source', 'custom')
  await expect(item).toContainText(label)
  await expect(item).not.toContainText(label === 'Dish' ? 'Custom' : 'Dish')
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/food/search**', (route) => route.fulfill(json([])))
})

test('search results label a dish Dish and a plain custom food Custom', async ({ page }) => {
  await signUp(page)
  await openFood(page)
  await saveDish(page)
  await savePlain(page)

  await expectLabel(await findResult(page, DISH), 'Dish')
  await expectLabel(await findResult(page, PLAIN), 'Custom')
})

test('a logged dish shows Dish and a plain custom food shows Custom, also after a reload', async ({ page }) => {
  await signUp(page)
  await openFood(page)
  await saveDish(page)
  await savePlain(page)

  await log(await findResult(page, DISH), '150', 'Lunch')
  await expect(entries(page)).toHaveCount(1)
  await log(await findResult(page, PLAIN), '50', 'Dinner')
  await expect(entries(page)).toHaveCount(2)
  await expectLabel(entries(page).filter({ hasText: DISH }), 'Dish')
  await expectLabel(entries(page).filter({ hasText: PLAIN }), 'Custom')

  await page.reload()
  await expect(page.getByTestId('food')).toBeVisible()
  await expect(entries(page)).toHaveCount(2)
  await expectLabel(entries(page).filter({ hasText: DISH }), 'Dish')
  await expectLabel(entries(page).filter({ hasText: PLAIN }), 'Custom')
})

test('a logged dish is stored as source custom with the dish id as source_ref, like entries logged before the label', async ({ page }) => {
  await signUp(page)
  await openFood(page)
  const dishId = await saveDish(page)

  const insert = page.waitForRequest((r) => r.url().includes('/rest/v1/food_entry') && r.method() === 'POST')
  await log(await findResult(page, DISH), '150', 'Lunch')
  const body = (await insert).postDataJSON() as Record<string, unknown> | Record<string, unknown>[]
  const row = Array.isArray(body) ? body[0] : body
  // Slice 28's insert shape: no new keys, so rows logged before the label read the same way.
  expect(Object.keys(row).sort()).toEqual(['day', 'grams', 'kcal_100g', 'meal', 'name', 'protein_100g', 'source', 'source_ref'])
  expect(row.source).toBe('custom')
  expect(row.source_ref).toBe(dishId)

  // The stored row alone (source custom + dish id) is what makes it a Dish, before and after a reload.
  await expectLabel(entries(page).filter({ hasText: DISH }), 'Dish')
  await page.reload()
  await expect(page.getByTestId('food')).toBeVisible()
  await expectLabel(entries(page).filter({ hasText: DISH }), 'Dish')
})
