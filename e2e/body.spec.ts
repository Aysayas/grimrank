import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

// A 1x1 PNG made from bytes in the test; no fixture file.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64')

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('body'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function openBody(page: Page) {
  await page.goto('/status')
  await page.getByRole('link', { name: 'Body', exact: true }).click()
  await expect(page).toHaveURL(/\/body$/)
  await expect(page.getByTestId('body')).toBeVisible()
}

// The browser's local date, which the Date field defaults to.
const localDay = (page: Page, daysAgo = 0) =>
  page.evaluate((n) => {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }, daysAgo)

async function save(page: Page, fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByRole('button', { name: 'Save entry' }).click()
}

const entries = (page: Page) => page.getByTestId('body-entry')
const weightPoints = (page: Page) => page.getByTestId('weight-chart').locator('circle[data-day]')
const measurePoints = (page: Page) => page.getByTestId('measure-chart').locator('circle[data-day]')
const photos = (page: Page) => page.getByTestId('progress-photo')
const NO_WEIGHT = 'Log a weigh-in to see your chart.'
const NO_MEASURE = 'Log a measurement to see your chart.'
const NO_PHOTOS = 'No progress photos yet. Photos stay on this device.'

test('new lifter logs a weigh-in with a measurement and a note and sees it charted', async ({ page }) => {
  await signUp(page)
  await openBody(page)
  const today = await localDay(page)

  await expect(page.getByText(NO_WEIGHT, { exact: true })).toBeVisible()
  await expect(page.getByText(NO_MEASURE, { exact: true })).toBeVisible()
  await expect(page.getByText(NO_PHOTOS, { exact: true })).toBeVisible()
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(today)

  await save(page, { 'Weight (kg)': '80.5', 'Waist (cm)': '85', 'Physique notes': 'Leaner' })
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page)).toHaveAttribute('data-day', today)
  await expect(entries(page)).toContainText('80.5 kg')
  await expect(entries(page)).toContainText('Leaner')
  await expect(weightPoints(page)).toHaveCount(1)
  await expect(weightPoints(page)).toHaveAttribute('data-kg', '80.5')
  await expect(weightPoints(page)).toHaveAttribute('data-day', today)
  await expect(page.getByLabel('Measurement').locator('option:checked')).toHaveText('Waist')
  await expect(measurePoints(page)).toHaveCount(1)
  await expect(measurePoints(page)).toHaveAttribute('data-cm', '85')
  await expect(page.getByText(NO_WEIGHT, { exact: true })).toHaveCount(0)
  await expect(page.getByText(NO_MEASURE, { exact: true })).toHaveCount(0)

  await page.getByLabel('Date', { exact: true }).fill(today)
  await save(page, { 'Weight (kg)': '80' })
  await expect(weightPoints(page)).toHaveAttribute('data-kg', '80')
  await expect(weightPoints(page)).toHaveCount(1)
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page)).toContainText('80 kg')
})

test('entries on two days chart oldest first and an unlogged measurement shows empty', async ({ page }) => {
  await signUp(page)
  await openBody(page)
  const today = await localDay(page)
  const yesterday = await localDay(page, 1)

  await save(page, { 'Weight (kg)': '80', 'Waist (cm)': '85' })
  await expect(entries(page)).toHaveCount(1)
  await page.getByLabel('Date', { exact: true }).fill(yesterday)
  await save(page, { 'Weight (kg)': '82', 'Waist (cm)': '87' })
  await expect(entries(page)).toHaveCount(2)

  await expect(weightPoints(page)).toHaveCount(2)
  await expect(weightPoints(page).nth(0)).toHaveAttribute('data-day', yesterday)
  await expect(weightPoints(page).nth(0)).toHaveAttribute('data-kg', '82')
  await expect(weightPoints(page).nth(1)).toHaveAttribute('data-day', today)
  await expect(weightPoints(page).nth(1)).toHaveAttribute('data-kg', '80')
  await expect(measurePoints(page)).toHaveCount(2)
  await expect(measurePoints(page).nth(0)).toHaveAttribute('data-cm', '87')

  await expect(entries(page).first()).toHaveAttribute('data-day', today)
  await expect(entries(page).nth(1)).toHaveAttribute('data-day', yesterday)

  await page.getByLabel('Measurement').selectOption({ label: 'Chest' })
  await expect(page.getByText(NO_MEASURE, { exact: true })).toBeVisible()
  await expect(measurePoints(page)).toHaveCount(0)
})

test('progress photos stay on the device, survive a reload and can be deleted', async ({ page }) => {
  await signUp(page)
  await openBody(page)
  const today = await localDay(page)
  await expect(page.getByText(NO_PHOTOS, { exact: true })).toBeVisible()

  const leaks: string[] = []
  const pngHex = PNG.toString('hex')
  page.on('request', (req) => {
    const body = req.postDataBuffer()
    if (new URL(req.url()).pathname.includes('/storage/')) leaks.push(`storage path: ${req.url()}`)
    if (body && body.toString('hex').includes(pngHex)) leaks.push(`png bytes sent to: ${req.url()}`)
  })

  await page.getByLabel('Add progress photo').setInputFiles({ name: 'progress.png', mimeType: 'image/png', buffer: PNG })
  await expect(photos(page)).toHaveCount(1)
  await expect(photos(page)).toHaveAttribute('data-day', today)
  await expect(photos(page).locator('img')).toHaveAttribute('src', /^blob:/)
  await expect(page.getByText(NO_PHOTOS, { exact: true })).toHaveCount(0)
  expect(leaks, 'no request carried the photo').toEqual([])

  await page.reload()
  await expect(page.getByTestId('body')).toBeVisible()
  await expect(photos(page)).toHaveCount(1)
  await expect(photos(page).locator('img')).toHaveAttribute('src', /^blob:/)

  await photos(page).getByRole('button', { name: 'Delete photo' }).click()
  await expect(photos(page)).toHaveCount(0)
  await expect(page.getByText(NO_PHOTOS, { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('body')).toBeVisible()
  await expect(photos(page)).toHaveCount(0)
  await expect(page.getByText(NO_PHOTOS, { exact: true })).toBeVisible()
  expect(leaks, 'no request carried the photo').toEqual([])
})
