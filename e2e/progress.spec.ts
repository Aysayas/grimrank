import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'correct-horse-1'
// Catalogue names are Ascend's exact names (the copied list spells it "Overhead press").
const BENCH = 'Bench Press'
const OHP = 'Overhead press'
const newEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function signUp(page: Page) {
  await page.goto('/sign-up')
  await page.getByLabel('Email').fill(newEmail('progress'))
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page).toHaveURL(/\/status$/)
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

const picker = (page: Page) => page.getByTestId('quest-picker')
const ranks = (page: Page) => page.getByTestId('muscle-rank')
const card = (page: Page, name: string) =>
  page.getByTestId('session-exercise').filter({ has: page.getByRole('heading', { name, exact: true }) })

// Picks a quest on Status and starts it, landing on /workout.
async function startQuest(page: Page, name: string) {
  await page.goto('/status')
  await picker(page).getByRole('radio', { name, exact: true }).check()
  await picker(page).getByRole('button', { name: 'Start quest' }).click()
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

// First quest: Bench 60 x 8 twice, OHP 40 x 5 once.
async function firstQuest(page: Page) {
  await startQuest(page, 'Push A')
  await logSet(page, BENCH, '60', '8')
  await card(page, BENCH).getByRole('button', { name: 'Log set' }).click()
  await logSet(page, OHP, '40', '5')
  await finish(page)
}

test('new lifter sees level 1, unranked muscles and the quest picker', async ({ page }) => {
  await signUp(page)
  await expect(page.getByText('Level 1', { exact: true })).toBeVisible()
  await expect(page.getByText('0 / 100 XP', { exact: true })).toBeVisible()
  await expect(page.getByText('Day streak 0', { exact: true })).toBeVisible()
  await expect(ranks(page)).toHaveCount(18)
  for (const item of await ranks(page).all()) await expect(item).toHaveText(/ —$/)
  await expect(ranks(page).first()).toHaveText('Chest —')
  await expect(page.getByTestId('empty-state')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Make a routine to get quests' })).toHaveAttribute('href', '/routines')

  await makeRoutine(page, 'Push A', [BENCH, OHP])
  await page.goto('/status')
  await expect(picker(page).getByRole('radio', { name: 'Push A', exact: true })).toBeChecked()
  await picker(page).getByRole('button', { name: 'Start quest' }).click()
  await expect(page).toHaveURL(/\/workout$/)
  await expect(card(page, BENCH)).toBeVisible()
  await expect(card(page, OHP)).toBeVisible()
})

test('finishing a quest shows xp, quest reward, level up and rank ups', async ({ page }) => {
  await signUp(page)
  await makeRoutine(page, 'Push A', [BENCH, OHP])
  await firstQuest(page)

  const reward = page.getByTestId('reward')
  await expect(reward.getByText('+110 XP', { exact: true })).toBeVisible()
  await expect(reward.getByText('Quest complete +50 XP', { exact: true })).toBeVisible()
  await expect(reward.getByText('Level up · Level 2', { exact: true })).toBeVisible()
  await expect(reward.getByText('Rank up · Chest F', { exact: true })).toBeVisible()
  await expect(reward.getByText('Rank up · Front delts F', { exact: true })).toBeVisible()
  await expect(reward.getByText('Rank up · Triceps F', { exact: true })).toBeVisible()
  await expect(reward).not.toContainText('Side delts')
  await expect(reward).not.toContainText('No rank-ups this time')
})

test('status shows the new level, streak and muscle ranks', async ({ page }) => {
  await signUp(page)
  await makeRoutine(page, 'Push A', [BENCH, OHP])
  await firstQuest(page)

  await page.goto('/status')
  await expect(page.getByText('Level 2', { exact: true })).toBeVisible()
  await expect(page.getByText('10 / 200 XP', { exact: true })).toBeVisible()
  await expect(page.getByText('Day streak 1', { exact: true })).toBeVisible()
  for (const rank of ['Chest F', 'Triceps F', 'Front delts F', 'Side delts —'])
    await expect(ranks(page).filter({ hasText: rank })).toHaveText(rank)
  await expect(page.getByTestId('empty-state')).toHaveCount(0)
})

test('an unfinished quest gives set xp only', async ({ page }) => {
  await signUp(page)
  await makeRoutine(page, 'Push A', [BENCH, OHP])
  await firstQuest(page)
  await startQuest(page, 'Push A')
  await logSet(page, BENCH, '65', '5')
  await finish(page)

  const reward = page.getByTestId('reward')
  await expect(reward.getByText('+20 XP', { exact: true })).toBeVisible()
  await expect(reward.getByText('No rank-ups this time', { exact: true })).toBeVisible()
  await expect(reward).not.toContainText('Quest complete')
  await expect(reward).not.toContainText('Level up')

  await page.goto('/status')
  await expect(page.getByText('30 / 200 XP', { exact: true })).toBeVisible()
})

test('quest picker remembers the last quest', async ({ page }) => {
  await signUp(page)
  await makeRoutine(page, 'Push A', [BENCH, OHP])
  await makeRoutine(page, 'Pull A', ['Pull Ups'])
  await startQuest(page, 'Pull A')

  await page.goto('/status')
  await page.reload()
  await expect(picker(page).getByRole('radio', { name: 'Pull A', exact: true })).toBeChecked()
  await expect(picker(page).getByRole('radio', { name: 'Push A', exact: true })).not.toBeChecked()
})
