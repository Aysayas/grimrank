import { expect, test, type Page } from '@playwright/test'

const ALLOWED_HOSTS = ['127.0.0.1:55330', '127.0.0.1:55321']
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('privacy'))
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

const privacyHeading = (page: Page) => page.getByRole('heading', { name: 'PRIVACY' })

test('privacy page states the draft privacy baseline', async ({ page }) => {
  await page.goto('/privacy')
  await expect(privacyHeading(page)).toBeVisible()
  await expect(page.getByText('Draft', { exact: true })).toBeVisible()
  for (const claim of [
    /no third-party analytics or trackers/i,
    /no ads/i,
    /never sold/i,
    /export all your data/i,
    /progress photos stay on your device/i,
  ]) {
    await expect(page.getByText(claim)).toBeVisible()
  }
})

test('privacy page opens signed out and signed in', async ({ page }) => {
  await page.goto('/privacy')
  await expect(privacyHeading(page)).toBeVisible()
  await expect(page).toHaveURL(/\/privacy$/)

  await signUp(page)
  await page.goto('/privacy')
  await expect(privacyHeading(page)).toBeVisible()
  await expect(page).toHaveURL(/\/privacy$/)
})

test('sign in, sign up and status link to the privacy page', async ({ page }) => {
  for (const path of ['/sign-in', '/sign-up']) {
    await page.goto(path)
    await page.getByRole('link', { name: 'Privacy' }).click()
    await expect(page).toHaveURL(/\/privacy$/)
    await expect(privacyHeading(page)).toBeVisible()
  }

  await signUp(page)
  await page.getByRole('link', { name: 'Privacy' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(privacyHeading(page)).toBeVisible()
})

test('app makes no requests to third-party hosts', async ({ page }) => {
  const foreign: string[] = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (/^(https?|wss?):$/.test(url.protocol) && !ALLOWED_HOSTS.includes(url.host)) foreign.push(req.url())
  })

  await signUp(page)
  await expect(page.getByRole('heading', { name: 'STATUS' })).toBeVisible()
  await page.goto('/privacy')
  await expect(privacyHeading(page)).toBeVisible()
  await page.waitForLoadState('networkidle')

  expect(foreign).toEqual([])
})
