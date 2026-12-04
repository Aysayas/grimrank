import { expect, test, type Browser, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const rand = () => Math.random().toString(36).slice(2, 10)
const newEmail = (tag: string) => `${tag}-${Date.now()}-${rand()}@example.com`
// A fresh valid username. Newer runs sort first (fixed-width countdown), so at equal week XP this run's
// lifter stays inside the 50-row cap of the shared `everyone` board.
const newUsername = () => `e${(9e12 - Date.now()).toString(36).padStart(9, '0')}${rand().slice(0, 6).padEnd(6, '0')}`

type Lifter = { page: Page; username: string; name: string }

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('board'))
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

// A signed-up lifter in their own browser context with a saved profile.
async function lifter(browser: Browser, baseURL: string | undefined, tag: string, visibility: 'Public' | 'Friends only' | 'Private'): Promise<Lifter> {
  const page = await (await browser.newContext({ baseURL })).newPage()
  const l = { page, username: newUsername(), name: `${tag} ${rand().slice(0, 4)}` }
  await signUp(page)
  await page.goto('/profile')
  await saveProfile(page, l.username, l.name, visibility)
  await expect(page.getByLabel("Friend's username", { exact: true })).toBeVisible()
  return l
}

async function befriend(from: Lifter, to: Lifter) {
  await from.page.goto('/profile')
  await from.page.getByLabel("Friend's username", { exact: true }).fill(to.username)
  await from.page.getByRole('button', { name: 'Send request' }).click()
  await expect(from.page.getByTestId('sent-request')).toHaveCount(1)
  await to.page.goto('/profile')
  const req = to.page.locator(`[data-testid="friend-request"][data-username="${from.username}"]`)
  await expect(req).toHaveCount(1)
  await req.getByRole('button', { name: 'Accept' }).click()
  await expect(to.page.getByTestId('friend')).toHaveCount(1)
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

async function logSet(page: Page, name: string, weight: string, reps: string) {
  const c = card(page, name)
  await c.getByLabel('Weight (kg)').fill(weight)
  await c.getByLabel('Reps').fill(reps)
  await c.getByRole('button', { name: 'Log set' }).click()
}

// Push A quest: Bench 60 x 8 twice, OHP 40 x 5 once = 3 sets, 1160 kg, 110 XP (60 sets + 50 quest), level 2.
async function pushQuest(page: Page) {
  await makeRoutine(page, 'Push A', [BENCH, OHP])
  await page.goto('/status')
  const picker = page.getByTestId('quest-picker')
  await picker.getByRole('radio', { name: 'Push A', exact: true }).check()
  await picker.getByRole('button', { name: 'Start quest' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await logSet(page, BENCH, '60', '8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await logSet(page, OHP, '40', '5')
  await expect(page.getByTestId('sync-status')).toHaveText('Synced')
  await page.getByRole('button', { name: 'Finish workout' }).click()
  await expect(page).toHaveURL(/\/history\?id=[^&]+$/)
}

// A and B (both public) become friends, then A finishes the Push A quest.
async function friendsAfterAWorkout(browser: Browser, baseURL: string | undefined) {
  const a = await lifter(browser, baseURL, 'Ash', 'Public')
  const b = await lifter(browser, baseURL, 'Brin', 'Public')
  await befriend(a, b)
  await pushQuest(a.page)
  return { a, b }
}

async function openFromStatus(page: Page, link: 'Leaderboard' | 'Feed') {
  await page.goto('/status')
  await page.getByRole('link', { name: link, exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/${link.toLowerCase()}$`))
}

const rows = (page: Page) => page.getByTestId('leaderboard-row')
const rowOf = (page: Page, username: string) => page.locator(`[data-testid="leaderboard-row"][data-username="${username}"]`)

test("friends see each other ranked by this week's xp", async ({ browser, baseURL }) => {
  const { a, b } = await friendsAfterAWorkout(browser, baseURL)

  await openFromStatus(a.page, 'Leaderboard')
  await expect(a.page.getByRole('button', { name: 'Friends', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(a.page.getByRole('button', { name: 'Everyone', exact: true })).not.toHaveAttribute('aria-pressed', 'true')
  await expect(a.page.getByRole('heading', { name: 'This week', exact: true })).toBeVisible()
  await expect(rows(a.page)).toHaveCount(2)
  const top = rows(a.page).nth(0)
  await expect(top).toHaveAttribute('data-username', a.username)
  await expect(top).toHaveAttribute('data-rank', '1')
  await expect(top).toHaveAttribute('data-me', 'true')
  await expect(top).toContainText(a.name)
  await expect(top).toContainText(a.username)
  await expect(top.getByText('110 XP', { exact: true })).toBeVisible()
  await expect(top.getByText('Lv 2', { exact: true })).toBeVisible()
  const second = rows(a.page).nth(1)
  await expect(second).toHaveAttribute('data-username', b.username)
  await expect(second).toHaveAttribute('data-rank', '2')
  await expect(second).not.toHaveAttribute('data-me', 'true')
  await expect(second.getByText('0 XP', { exact: true })).toBeVisible()
  await expect(second.getByText('Lv 1', { exact: true })).toBeVisible()

  await openFromStatus(b.page, 'Leaderboard')
  await expect(rows(b.page)).toHaveCount(2)
  await expect(rows(b.page).nth(0)).toHaveAttribute('data-username', a.username)
  await expect(rows(b.page).nth(0)).toHaveAttribute('data-rank', '1')
  await expect(rows(b.page).nth(1)).toHaveAttribute('data-username', b.username)
  await expect(rows(b.page).nth(1)).toHaveAttribute('data-rank', '2')
  await expect(rows(b.page).nth(1)).toHaveAttribute('data-me', 'true')
})

test("a friend's finished workout shows in the feed and strangers only see public boards", async ({ browser, baseURL }) => {
  const { a, b } = await friendsAfterAWorkout(browser, baseURL)

  await openFromStatus(b.page, 'Feed')
  const items = b.page.getByTestId('feed-item')
  await expect(items).toHaveCount(1)
  await expect(items).toHaveAttribute('data-username', a.username)
  await expect(items).toContainText(`${a.name} finished a workout`)
  await expect(items).toContainText('3 sets')
  await expect(items).toContainText('1160 kg')
  await expect(items).toContainText('+110 XP')

  const c = await lifter(browser, baseURL, 'Cole', 'Public')
  await openFromStatus(c.page, 'Leaderboard')
  await c.page.getByRole('button', { name: 'Everyone', exact: true }).click()
  await expect(c.page.getByRole('button', { name: 'Everyone', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(rowOf(c.page, a.username)).toHaveCount(1)
  await c.page.getByRole('button', { name: 'Friends', exact: true }).click()
  await expect(c.page.getByRole('button', { name: 'Friends', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(rowOf(c.page, c.username)).toHaveCount(1)
  await expect(rowOf(c.page, a.username)).toHaveCount(0)

  await openFromStatus(c.page, 'Feed')
  await expect(c.page.getByText('No workouts from you or your friends yet.', { exact: true })).toBeVisible()
  await expect(c.page.getByTestId('feed-item')).toHaveCount(0)
})

test('lifters without a profile are asked to make one', async ({ page }) => {
  await signUp(page)

  await openFromStatus(page, 'Leaderboard')
  await expect(page.getByText('Make a profile to join leaderboards.', { exact: true })).toBeVisible()
  await expect(page.locator('a[href="/profile"]').first()).toBeVisible()
  await expect(rows(page)).toHaveCount(0)

  await openFromStatus(page, 'Feed')
  await expect(page.getByText('Make a profile to see your feed.', { exact: true })).toBeVisible()
  await expect(page.locator('a[href="/profile"]').first()).toBeVisible()
  await expect(page.getByTestId('feed-item')).toHaveCount(0)
})
