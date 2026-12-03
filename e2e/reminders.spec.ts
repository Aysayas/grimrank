import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('reminders'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

// No real push service locally: subscribe returns a fake subscription kept in localStorage so it survives reloads.
function fakePush() {
  if (typeof PushManager === 'undefined') return
  const KEY = 'test-fake-push-endpoint'
  const make = (endpoint: string) => ({
    endpoint,
    expirationTime: null,
    options: { userVisibleOnly: true, applicationServerKey: null },
    getKey: () => null,
    toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: 'BFakeP256dhKeyForTests', auth: 'fakeAuthSecret' } }),
    unsubscribe: async () => { localStorage.removeItem(KEY); return true },
  })
  PushManager.prototype.subscribe = async function () {
    const endpoint = `https://push.example.test/${crypto.randomUUID()}`
    localStorage.setItem(KEY, endpoint)
    return make(endpoint) as unknown as PushSubscription
  }
  PushManager.prototype.getSubscription = async function () {
    const endpoint = localStorage.getItem(KEY)
    return endpoint ? (make(endpoint) as unknown as PushSubscription) : null
  }
}

const card = (page: Page) => page.getByTestId('reminders')

test('reminders turn on and off from status and explain when notifications are blocked', async ({ page, context, browser, baseURL }) => {
  await context.grantPermissions(['notifications'], { origin: baseURL })
  await context.addInitScript(fakePush)
  await signUp(page)

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
  await expect.poll(() => page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration('/')
    return reg?.active ? reg.scope : null
  }), { timeout: 15_000 }).toBe(`${baseURL}/`)

  await expect(card(page).getByRole('heading', { name: 'Workout reminders' })).toBeVisible()
  const time = card(page).getByLabel('Reminder time')
  await expect(time.locator('option')).toHaveCount(24)
  await expect(time.locator('option:checked')).toHaveText('18:00')
  await time.selectOption({ label: '19:00' })
  await card(page).getByRole('button', { name: 'Turn on reminders' }).click()
  await expect(page.getByTestId('reminders-on')).toHaveText('Reminders on at 19:00')
  await expect(card(page).getByRole('button', { name: 'Turn off reminders' })).toBeVisible()

  await page.reload()
  await expect(page.getByTestId('reminders-on')).toHaveText('Reminders on at 19:00')

  await card(page).getByRole('button', { name: 'Turn off reminders' }).click()
  await expect(card(page).getByRole('button', { name: 'Turn on reminders' })).toBeVisible()
  await expect(page.getByTestId('reminders-on')).toHaveCount(0)
  await page.reload()
  await expect(card(page).getByRole('button', { name: 'Turn on reminders' })).toBeVisible()
  await expect(page.getByTestId('reminders-on')).toHaveCount(0)

  const denied = await browser.newContext({ baseURL })
  await denied.addInitScript(fakePush)
  await denied.addInitScript(() => { Notification.requestPermission = async () => 'denied' })
  const other = await denied.newPage()
  await signUp(other)
  await card(other).getByRole('button', { name: 'Turn on reminders' }).click()
  await expect(other.getByTestId('reminders-blocked')).toHaveText('Reminders need notifications allowed on an installed Grimrank app.')
  await expect(other.getByTestId('reminders-on')).toHaveCount(0)
  expect(await other.evaluate(() => localStorage.getItem('test-fake-push-endpoint')), 'never subscribed').toBeNull()
  await other.reload()
  await expect(card(other).getByRole('heading', { name: 'Workout reminders' })).toBeVisible()
  await expect(other.getByTestId('reminders-on')).toHaveCount(0)
  await denied.close()
})
