import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

const MAILPIT = 'http://127.0.0.1:55324'
const PASSWORD = 'correct-horse-1'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page, email: string, password = PASSWORD) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
}

async function resetLink(request: APIRequestContext, email: string) {
  let id = ''
  await expect.poll(async () => {
    const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    const body = (await res.json()) as { messages: { ID: string }[] }
    id = body.messages[0]?.ID ?? ''
    return id
  }, { timeout: 15_000 }).not.toBe('')
  const msg = (await (await request.get(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string }
  const link = msg.Text.match(/https?:\/\/\S+\/auth\/v1\/verify\?\S+/)?.[0]
  expect(link).toBeTruthy()
  return link!
}

test('sign up lands on the empty status screen', async ({ page }) => {
  await signUp(page, newEmail('signup'))
  await expect(page.getByRole('heading', { name: 'STATUS' })).toBeVisible()
  await expect(page.getByTestId('empty-state')).toBeVisible()
})

test('sign out then sign in, wrong password shows an error', async ({ page }) => {
  const email = newEmail('signin')
  await signUp(page, email)
  await signOut(page)

  await signIn(page, email, 'wrong-password-1')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page).toHaveURL(/\/sign-in$/)

  await signIn(page, email, PASSWORD)
  await expect(page).toHaveURL(/\/status$/)
})

test('signed-out visitor is sent from status to sign in', async ({ page }) => {
  await page.goto('/status')
  await expect(page).toHaveURL(/\/sign-in$/)
})

test('password reset through local mailpit sets a new password', async ({ page, request }) => {
  const email = newEmail('reset')
  const newPassword = 'new-horse-battery-2'
  await signUp(page, email)
  await signOut(page)

  await page.getByRole('link', { name: 'Forgot password' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send reset email' }).click()

  await page.goto(await resetLink(request, email))
  await expect(page.getByRole('heading', { name: 'Reset password' })).toBeVisible()
  await page.getByLabel('New password').fill(newPassword)
  await page.getByRole('button', { name: 'Set new password' }).click()
  await expect(page).toHaveURL(/\/status$/)

  await signOut(page)
  await signIn(page, email, PASSWORD)
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page).toHaveURL(/\/sign-in$/)
  await signIn(page, email, newPassword)
  await expect(page).toHaveURL(/\/status$/)
})

test('status screen uses the system blue look', async ({ page }) => {
  await signUp(page, newEmail('look'))
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(2, 5, 11)')
  const heading = page.getByRole('heading', { name: 'STATUS' })
  await expect(heading).toHaveCSS('text-transform', 'uppercase')
  await expect(heading).toHaveCSS('font-family', /^"?Rajdhani/)
  const panel = page.getByTestId('status-panel')
  await expect(panel).toHaveCSS('border-radius', '0px')
  const frame = await panel.evaluate((el) => {
    const s = getComputedStyle(el)
    return `${s.borderTopColor} ${s.boxShadow}`
  })
  // #5cc6f2 = rgb(92, 198, 242), #3fa9ff = rgb(63, 169, 255)
  expect(frame).toMatch(/rgba?\((92, 198, 242|63, 169, 255)/)
})
