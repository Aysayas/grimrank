import { execSync } from 'node:child_process'
import { expect, test, type Browser, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const GUILD = 'Iron Orcs'
const rand = () => Math.random().toString(36).slice(2, 10)
const newEmail = (tag: string) => `${tag}-${Date.now()}-${rand()}@example.com`
const newUsername = () => `e_${rand().padEnd(8, '0')}`

type Lifter = { page: Page; username: string; name: string }

// Guild names are unique and persist across runs: drop an earlier run's `Iron Orcs` (members cascade).
// Errors are ignored so a missing table reads as the test's own failure, not a setup crash.
function dropOldGuild() {
  try {
    execSync(`docker exec supabase_db_grimrank psql -U postgres -tAc "delete from public.guild where lower(name) = lower('${GUILD}')"`, { stdio: 'ignore' })
  } catch { /* see above */ }
}

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('guild'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function saveProfile(page: Page, username: string, name: string, visibility: 'Public' | 'Friends only' | 'Private') {
  await page.getByLabel('Username', { exact: true }).fill(username)
  await page.getByLabel('Display name', { exact: true }).fill(name)
  await page.getByLabel('Visibility', { exact: true }).selectOption({ label: visibility })
  const saved = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/rest/v1/profile') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Save profile' }).click()
  expect((await saved).status()).toBeLessThan(300)
}

// A signed-up lifter in their own browser context with a saved public profile.
async function lifter(browser: Browser, baseURL: string | undefined, tag: string): Promise<Lifter> {
  const page = await (await browser.newContext({ baseURL })).newPage()
  const l = { page, username: newUsername(), name: `${tag} ${rand().slice(0, 4)}` }
  await signUp(page)
  await page.goto('/profile')
  await saveProfile(page, l.username, l.name, 'Public')
  await expect(page.getByLabel("Friend's username", { exact: true })).toBeVisible()
  return l
}

async function makeRoutine(page: Page, name: string, exercises: string[]) {
  await page.goto('/routines')
  await page.getByRole('button', { name: 'New routine' }).click()
  await page.getByLabel('Routine name').fill(name)
  for (const exercise of exercises) {
    await page.getByLabel('Search exercises').fill(exercise)
    await page.getByRole('button', { name: `Add ${exercise}`, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByTestId('routine').filter({ has: page.getByRole('heading', { name, exact: true }) })).toBeVisible()
}

const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

async function startQuest(page: Page, name: string) {
  await page.goto('/status')
  const picker = page.getByTestId('quest-picker')
  await picker.getByRole('radio', { name, exact: true }).check()
  await picker.getByRole('button', { name: 'Start quest' }).click()
  await expect(page).toHaveURL(/\/workout$/)
}

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

async function finish(page: Page) {
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(/\/history\?id=[^&]+$/)
}

async function openGuild(page: Page) {
  await page.goto('/status')
  await page.getByRole('link', { name: 'Guild', exact: true }).click()
  await expect(page).toHaveURL(/\/guild$/)
}

const members = (page: Page) => page.getByTestId('guild-member')
const memberRow = (page: Page, username: string) => page.locator(`[data-testid="guild-member"][data-username="${username}"]`)
const quest = (page: Page) => page.getByTestId('guild-quest')

test('two lifters share a guild and its weekly quest', async ({ browser, baseURL }) => {
  dropOldGuild()
  const a = await lifter(browser, baseURL, 'Ash')
  const b = await lifter(browser, baseURL, 'Brin')

  await openGuild(a.page)
  await expect(a.page.getByText('You are not in a guild.', { exact: true })).toBeVisible()
  await a.page.getByLabel('Guild name', { exact: true }).fill(GUILD)
  await a.page.getByRole('button', { name: 'Create guild', exact: true }).click()
  await expect(a.page.getByTestId('guild')).toHaveAttribute('data-name', GUILD)
  await expect(a.page.getByTestId('guild')).toContainText(GUILD)
  await expect(quest(a.page)).toContainText('Weekly quest: 0 / 30 sets')
  await expect(quest(a.page)).toHaveAttribute('data-target', '30')
  await expect(quest(a.page)).toHaveAttribute('data-done', '0')
  await expect(members(a.page)).toHaveCount(1)

  await openGuild(b.page)
  await b.page.getByLabel('Guild name', { exact: true }).fill(GUILD.toLowerCase())
  await b.page.getByRole('button', { name: 'Join guild', exact: true }).click()
  await expect(b.page.getByTestId('guild')).toHaveAttribute('data-name', GUILD)
  await expect(members(b.page)).toHaveCount(2)
  await expect(quest(b.page)).toContainText('Weekly quest: 0 / 60 sets')
  await a.page.reload()
  await expect(members(a.page)).toHaveCount(2)
  await expect(quest(a.page)).toContainText('Weekly quest: 0 / 60 sets')

  await makeRoutine(b.page, 'Push A', [BENCH])
  await startQuest(b.page, 'Push A')
  await logSet(b.page, BENCH, '60', '8')
  await card(b.page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await finish(b.page)

  await openGuild(a.page)
  const bRow = memberRow(a.page, b.username)
  await expect(bRow).toHaveAttribute('data-sets', '2')
  await expect(bRow).toContainText(b.name)
  await expect(bRow).toContainText(b.username)
  await expect(bRow).toContainText('2 sets')
  await expect(quest(a.page)).toContainText('Weekly quest: 2 / 60 sets')
  await expect(quest(a.page)).toHaveAttribute('data-done', '2')
  await expect(quest(a.page)).not.toContainText('Quest complete')
  await expect(bRow.getByRole('button', { name: 'Kick' })).toBeVisible()
  await expect(memberRow(a.page, a.username).getByRole('button', { name: 'Kick' })).toHaveCount(0)
  await expect(a.page.getByRole('button', { name: 'Leave guild', exact: true })).toBeVisible()

  await openGuild(b.page)
  await expect(members(b.page)).toHaveCount(2)
  await expect(b.page.getByRole('button', { name: 'Kick' })).toHaveCount(0)
  await b.page.getByLabel('Reason', { exact: true }).fill('Testing the report button')
  await b.page.getByRole('button', { name: 'Send report', exact: true }).click()
  await expect(b.page.getByText('Report sent.', { exact: true })).toBeVisible()

  const page = await (await browser.newContext({ baseURL })).newPage()
  await signUp(page)
  await openGuild(page)
  await expect(page.getByText('Make a profile to join a guild.', { exact: true })).toBeVisible()
  await expect(page.locator('a[href="/profile"]').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create guild' })).toHaveCount(0)
})
