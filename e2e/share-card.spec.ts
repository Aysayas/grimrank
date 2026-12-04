import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// Helpers copied from e2e/history.spec.ts.
const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUpWithPushA(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('share'))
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
  await expect(pushA(page)).toBeVisible()
}

const pushA = (page: Page) =>
  page.getByTestId('routine').filter({ has: page.getByRole('heading', { name: 'Push A', exact: true }) })

async function startPushA(page: Page) {
  await page.goto('/routines')
  await pushA(page).getByRole('button', { name: 'Start' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await expect(card(page, BENCH)).toBeVisible()
}

const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

const SUMMARY_URL = /\/history\?id=[^&]+$/

async function finish(page: Page) {
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(SUMMARY_URL)
}

// Signs up, logs 2 Bench Press sets (60 x 8) and finishes, landing on the summary with its reward shown.
async function finishedBenchWorkout(page: Page) {
  await signUpWithPushA(page)
  await startPushA(page)
  await logSet(page, BENCH, '60', '8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await finish(page)
  await expect(page.getByText('Volume 960 kg')).toBeVisible()
  await expect(page.getByTestId('reward')).toBeVisible()
}

// The session's start date (today) in the browser's time zone, as YYYY-MM-DD.
const localDate = (page: Page) => page.evaluate(() => new Date().toLocaleDateString('en-CA'))

const naturalSize = (page: Page) =>
  page.getByTestId('share-card').evaluate((el: HTMLImageElement) => (el.complete ? [el.naturalWidth, el.naturalHeight] : null))

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

test("a finished workout's summary makes a 1080 square PNG card", async ({ page }) => {
  await finishedBenchWorkout(page)
  const summaryUrl = page.url()

  await page.getByRole('button', { name: 'Make share card' }).click()
  await expect(page.getByTestId('share-card')).toBeVisible()
  await expect(page.getByTestId('share-card')).toHaveAttribute('alt', 'Workout share card')
  await expect.poll(() => naturalSize(page)).toEqual([1080, 1080])

  const name = `grimrank-workout-${await localDate(page)}.png`
  const link = page.getByRole('link', { name: 'Download card' })
  await expect(link).toHaveAttribute('download', name)
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
  expect(download.suggestedFilename()).toBe(name)
  const bytes = readFileSync(await download.path())
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE)

  // An unfinished session's summary has no card button.
  await startPushA(page)
  const setPost = page.waitForRequest((r) => r.url().includes('/rest/v1/session_set') && r.method() === 'POST')
  await logSet(page, BENCH, '70', '3')
  const body = (await setPost).postDataJSON()
  const sessionId: string = (Array.isArray(body) ? body[0] : body).session_id
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.goto(`/history?id=${encodeURIComponent(sessionId)}`)
  await expect(page.getByText('Volume 210 kg')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Make share card' })).toHaveCount(0)

  // The finished one still offers it.
  await page.goto(summaryUrl)
  await expect(page.getByRole('button', { name: 'Make share card' })).toBeVisible()
})

test('the share card is made on the device with no upload', async ({ page, baseURL }) => {
  await finishedBenchWorkout(page)
  const origin = new URL(baseURL!).origin

  const requests: { url: string; method: string }[] = []
  page.on('request', (r) => requests.push({ url: r.url(), method: r.method() }))
  await page.getByRole('button', { name: 'Make share card' }).click()
  await expect.poll(() => naturalSize(page)).toEqual([1080, 1080])
  await page.waitForLoadState('networkidle')

  const http = requests.filter((r) => r.url.startsWith('http'))
  expect(http.filter((r) => new URL(r.url).origin !== origin)).toEqual([])
  expect(requests.filter((r) => ['POST', 'PUT', 'PATCH'].includes(r.method))).toEqual([])
})

test('share hands the card to the device share sheet when it takes files', async ({ page, context }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared: unknown[] }
    w.__shared = []
    Object.defineProperty(Navigator.prototype, 'canShare', {
      configurable: true,
      value: (data?: { files?: File[] }) => !!data?.files?.length,
    })
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: async (data: { files: File[]; title?: string }) => {
        w.__shared.push({ title: data.title, files: data.files.map((f) => ({ name: f.name, type: f.type, empty: f.size === 0 })) })
      },
    })
  })
  await finishedBenchWorkout(page)
  const summaryUrl = page.url()

  await page.getByRole('button', { name: 'Make share card' }).click()
  await expect(page.getByTestId('share-card')).toBeVisible()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  const name = `grimrank-workout-${await localDate(page)}.png`
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared)).toEqual([
    { title: 'Grimrank workout', files: [{ name, type: 'image/png', empty: false }] },
  ])

  // Without navigator.canShare there is no Share button.
  const plain = await context.newPage()
  await plain.addInitScript(() => { delete (Navigator.prototype as { canShare?: unknown }).canShare })
  await plain.goto(summaryUrl)
  await plain.getByRole('button', { name: 'Make share card' }).click()
  await expect(plain.getByTestId('share-card')).toBeVisible()
  await expect(plain.getByRole('link', { name: 'Download card' })).toBeVisible()
  await expect(plain.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0)
})
