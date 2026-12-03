import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

// Helpers copied from e2e/auth.spec.ts; the mailbox URL is overridable so a dead mailbox fails the demo.
const MAILPIT = process.env.DEMO_MAILPIT_URL || 'http://127.0.0.1:55324'
const PASSWORD = 'correct-horse-1'
const NEW_PASSWORD = 'new-horse-battery-2'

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

test('phase 1 demo: a stranger signs up, resets the password through the local mailbox and lands on the empty status screen', async ({ page, request }) => {
  const email = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
  await signOut(page)

  await page.getByRole('link', { name: 'Forgot password' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send reset email' }).click()

  await page.goto(await resetLink(request, email))
  await expect(page.getByRole('heading', { name: 'Reset password' })).toBeVisible()
  await page.getByLabel('New password').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Set new password' }).click()
  await expect(page).toHaveURL(/\/status$/)
  await expect(page.getByRole('heading', { name: 'STATUS' })).toBeVisible()
  await expect(page.getByTestId('empty-state')).toBeVisible()

  await signOut(page)
  await signIn(page, email, NEW_PASSWORD)
  await expect(page).toHaveURL(/\/status$/)
})
