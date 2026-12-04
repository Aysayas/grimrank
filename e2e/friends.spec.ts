import { expect, test, type Browser, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
const rand = () => Math.random().toString(36).slice(2, 10)
const newEmail = (tag: string) => `${tag}-${Date.now()}-${rand()}@example.com`
// A fresh valid username: `e_` + 8 lowercase letters or digits.
const newUsername = () => `e_${rand().padEnd(8, '0')}`
const MAKE_ONE = 'Make a profile so friends can find you.'
const FRIENDS_ONLY = 'This profile is visible to friends only.'
const PRIVATE = 'This profile is private.'

type Lifter = { page: Page; username: string; name: string }

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('friends'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function openProfile(page: Page) {
  await page.goto('/status')
  await page.getByRole('link', { name: 'Profile', exact: true }).click()
  await expect(page).toHaveURL(/\/profile$/)
}

// Saves the own-profile form and waits for the upsert to come back.
async function saveProfile(page: Page, username: string, name: string, visibility: 'Public' | 'Friends only' | 'Private') {
  await page.getByLabel('Username', { exact: true }).fill(username)
  await page.getByLabel('Display name', { exact: true }).fill(name)
  await page.getByLabel('Visibility', { exact: true }).selectOption({ label: visibility })
  const saved = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/rest/v1/profile') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Save profile' }).click()
  expect((await saved).status()).toBeLessThan(300)
}

// A signed-up lifter in their own browser context with a saved profile.
async function lifter(browser: Browser, baseURL: string | undefined, tag: string, visibility: 'Public' | 'Friends only' | 'Private'): Promise<Lifter> {
  const page = await (await browser.newContext({ baseURL })).newPage()
  const l = { page, username: newUsername(), name: `${tag} ${rand().slice(0, 4)}` }
  await signUp(page)
  await openProfile(page)
  await saveProfile(page, l.username, l.name, visibility)
  await expect(page.getByLabel("Friend's username", { exact: true })).toBeVisible()
  return l
}

async function sendRequest(from: Lifter, to: Lifter) {
  await from.page.goto('/profile')
  await from.page.getByLabel("Friend's username", { exact: true }).fill(to.username)
  await from.page.getByRole('button', { name: 'Send request' }).click()
}

async function acceptFrom(addressee: Lifter, requester: Lifter) {
  await addressee.page.goto('/profile')
  const req = addressee.page.locator(`[data-testid="friend-request"][data-username="${requester.username}"]`)
  await expect(req).toHaveCount(1)
  await req.getByRole('button', { name: 'Accept' }).click()
  await expect(addressee.page.getByTestId('friend')).toHaveCount(1)
}

const viewOf = (page: Page) => page.getByTestId('profile-view')

test('new lifter makes a public profile that survives a reload', async ({ page }) => {
  await signUp(page)
  await openProfile(page)
  await expect(page.getByText(MAKE_ONE, { exact: true })).toBeVisible()

  const username = newUsername()
  const name = 'Grim Grace'
  await saveProfile(page, username, name, 'Public')
  await expect(page.getByText(MAKE_ONE, { exact: true })).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel('Username', { exact: true })).toHaveValue(username)
  await expect(page.getByLabel('Display name', { exact: true })).toHaveValue(name)
  await expect(page.getByLabel('Visibility', { exact: true }).locator('option:checked')).toHaveText('Public')
  await expect(page.getByText(MAKE_ONE, { exact: true })).toHaveCount(0)

  await page.goto(`/profile?u=${username}`)
  await expect(viewOf(page)).toHaveAttribute('data-username', username)
  await expect(viewOf(page)).toHaveAttribute('data-visibility', 'public')
  await expect(viewOf(page)).toContainText(username)
  await expect(viewOf(page)).toContainText(name)
  await expect(viewOf(page)).toContainText('0 friends')
})

test('two lifters become friends by username and can unfriend', async ({ browser, baseURL }) => {
  const a = await lifter(browser, baseURL, 'Ash', 'Public')
  const b = await lifter(browser, baseURL, 'Brin', 'Public')

  await sendRequest(a, b)
  await expect(a.page.getByTestId('sent-request')).toHaveCount(1)
  await expect(a.page.getByTestId('sent-request')).toHaveAttribute('data-username', b.username)

  await b.page.goto('/profile')
  await expect(b.page.getByTestId('friend-request')).toHaveCount(1)
  await expect(b.page.getByTestId('friend-request')).toHaveAttribute('data-username', a.username)
  await acceptFrom(b, a)
  for (const [me, other] of [[b, a], [a, b]] as const) {
    await me.page.goto('/profile')
    await expect(me.page.getByTestId('friend')).toHaveCount(1)
    await expect(me.page.getByTestId('friend')).toHaveAttribute('data-username', other.username)
    await expect(me.page.getByTestId('friend').getByRole('link')).toHaveAttribute('href', `/profile?u=${other.username}`)
    await expect(me.page.getByTestId('friend-request')).toHaveCount(0)
    await expect(me.page.getByTestId('sent-request')).toHaveCount(0)
  }

  await b.page.goto(`/profile?u=${a.username}`)
  await expect(viewOf(b.page)).toContainText('1 friends')

  await a.page.goto('/profile')
  await a.page.getByTestId('friend').getByRole('button', { name: 'Remove' }).click()
  for (const me of [a, b]) {
    await me.page.goto('/profile')
    await me.page.reload()
    await expect(me.page.getByText('No friends yet.', { exact: true })).toBeVisible()
    await expect(me.page.getByTestId('friend')).toHaveCount(0)
  }
})

test('friends-only and private profiles hide details from people who may not see them', async ({ browser, baseURL }) => {
  const a = await lifter(browser, baseURL, 'Ash', 'Public')
  const b = await lifter(browser, baseURL, 'Brin', 'Friends only')
  const c = await lifter(browser, baseURL, 'Cole', 'Public')

  await c.page.goto(`/profile?u=${b.username}`)
  await expect(viewOf(c.page)).toHaveAttribute('data-visibility', 'friends')
  await expect(viewOf(c.page)).toContainText(b.username)
  await expect(c.page.getByText(FRIENDS_ONLY, { exact: true })).toBeVisible()
  await expect(c.page.getByText(b.name)).toHaveCount(0)
  await c.page.getByRole('button', { name: 'Send request' }).click()
  await expect(c.page.getByText('Request sent', { exact: true })).toBeVisible()

  await sendRequest(a, b)
  await expect(a.page.getByTestId('sent-request')).toHaveCount(1)
  await acceptFrom(b, a)
  await a.page.goto(`/profile?u=${b.username}`)
  await expect(viewOf(a.page)).toContainText(b.name)
  await expect(a.page.getByText(FRIENDS_ONLY, { exact: true })).toHaveCount(0)

  await b.page.goto('/profile')
  await saveProfile(b.page, b.username, b.name, 'Private')
  await a.page.goto(`/profile?u=${b.username}`)
  await expect(viewOf(a.page)).toHaveAttribute('data-visibility', 'private')
  await expect(a.page.getByText(PRIVATE, { exact: true })).toBeVisible()
  await expect(a.page.getByText(b.name)).toHaveCount(0)
})
