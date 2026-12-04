import { expect, test, type Browser, type Page } from '@playwright/test'

// Helpers copied from e2e/leaderboard.spec.ts and e2e/guilds.spec.ts. DEMO_SKIP_FRIEND=1 skips the friend request, so the demo must fail.
const SKIP_FRIEND = process.env.DEMO_SKIP_FRIEND === '1'
const PASSWORD = 'correct-horse-1'
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const rand = () => Math.random().toString(36).slice(2, 10)
const newEmail = (tag: string) => `${tag}-${Date.now()}-${rand()}@example.com`
// Same shape as e2e/leaderboard.spec.ts: newer runs sort first, so this run's lifters stay inside the 50-row `everyone` cap.
const newUsername = () => `e${(9e12 - Date.now()).toString(36).padStart(9, '0')}${rand().slice(0, 6).padEnd(6, '0')}`

type Lifter = { page: Page; username: string; name: string }

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('demo6'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
}

async function lifter(browser: Browser, baseURL: string | undefined, tag: string): Promise<Lifter> {
  const page = await (await browser.newContext({ baseURL })).newPage()
  const l = { page, username: newUsername(), name: `${tag} ${rand().slice(0, 4)}` }
  await signUp(page)
  await page.goto('/profile')
  await page.getByLabel('Username', { exact: true }).fill(l.username)
  await page.getByLabel('Display name', { exact: true }).fill(l.name)
  await page.getByLabel('Visibility', { exact: true }).selectOption({ label: 'Public' })
  const saved = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/rest/v1/profile') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Save profile' }).click()
  expect((await saved).status()).toBeLessThan(300)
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

async function openFromStatus(page: Page, link: 'Guild' | 'Leaderboard' | 'Feed') {
  await page.goto('/status')
  await page.getByRole('link', { name: link, exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/${link.toLowerCase()}$`))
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

// Push A quest: Bench 60 x 8 twice, OHP 40 x 5 once, then finish.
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

test('phase 6 demo: two accounts are friends, in one guild, on a leaderboard, and see each other in the feed', async ({ browser, baseURL }) => {
  const a = await lifter(browser, baseURL, 'Ash')
  const b = await lifter(browser, baseURL, 'Brin')
  const pairs = [[a, b], [b, a]] as const

  if (!SKIP_FRIEND) await befriend(a, b)
  for (const [me, other] of pairs) {
    await me.page.goto('/profile')
    await expect(me.page.getByTestId('friend')).toHaveCount(1)
    await expect(me.page.getByTestId('friend')).toHaveAttribute('data-username', other.username)
  }

  const guild = `Demo ${rand()}`
  await openFromStatus(a.page, 'Guild')
  await a.page.getByLabel('Guild name', { exact: true }).fill(guild)
  await a.page.getByRole('button', { name: 'Create guild', exact: true }).click()
  await expect(a.page.getByTestId('guild')).toHaveAttribute('data-name', guild)
  await openFromStatus(b.page, 'Guild')
  await b.page.getByLabel('Guild name', { exact: true }).fill(guild)
  await b.page.getByRole('button', { name: 'Join guild', exact: true }).click()
  await expect(b.page.getByTestId('guild')).toHaveAttribute('data-name', guild)
  await a.page.reload()
  for (const { page } of [a, b]) {
    await expect(page.getByTestId('guild')).toHaveAttribute('data-name', guild)
    await expect(page.getByTestId('guild-member')).toHaveCount(2)
    for (const l of [a, b]) await expect(page.locator(`[data-testid="guild-member"][data-username="${l.username}"]`)).toHaveCount(1)
  }

  await pushQuest(a.page)
  await pushQuest(b.page)

  for (const [me, other] of pairs) {
    await openFromStatus(me.page, 'Leaderboard')
    await me.page.getByRole('button', { name: 'Friends', exact: true }).click()
    await expect(me.page.getByRole('button', { name: 'Friends', exact: true })).toHaveAttribute('aria-pressed', 'true')
    const rows = me.page.getByTestId('leaderboard-row')
    await expect(rows).toHaveCount(2)
    await expect(me.page.locator(`[data-testid="leaderboard-row"][data-username="${me.username}"]`)).toHaveAttribute('data-me', 'true')
    await expect(me.page.locator(`[data-testid="leaderboard-row"][data-username="${other.username}"]`)).toHaveCount(1)

    await openFromStatus(me.page, 'Feed')
    const item = me.page.locator(`[data-testid="feed-item"][data-username="${other.username}"]`)
    await expect(item).toHaveCount(1)
    await expect(item).toContainText(`${other.name} finished a workout`)
  }
})
