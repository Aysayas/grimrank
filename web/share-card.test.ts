import { expect, test } from 'vitest'
import { cardLines } from './src/share-card.ts'

const base = { title: 'Push A', date: '12/4/2026', minutes: 45, volume: 1160, sets: 3 }

test("card lines show the workout's title, date, stats, PRs and reward", () => {
  expect(cardLines({
    ...base,
    prs: [{ exercise: 'Bench Press', weight_kg: 65 }],
    reward: { xp: 120, quest: false, level: 3, level_up: true, rank_ups: [{ muscle: 'front_delts', tier: 'Bronze' }] },
  })).toEqual(['PUSH A', '12/4/2026', '45 MIN', '1160 KG', '3 SETS', '+120 XP', 'LEVEL 3 · LEVEL UP', 'Bench Press · 65 KG', 'Front delts Bronze'])

  // No level-up: just the level.
  expect(cardLines({ ...base, prs: [], reward: { xp: 30, quest: false, level: 2, level_up: false, rank_ups: [] } }))
    .toEqual(['PUSH A', '12/4/2026', '45 MIN', '1160 KG', '3 SETS', '+30 XP', 'LEVEL 2'])

  // No reward, no PRs, no rank-ups: only the title, date and stats.
  expect(cardLines({ ...base, prs: [], reward: null })).toEqual(['PUSH A', '12/4/2026', '45 MIN', '1160 KG', '3 SETS'])
})

test('card lines cap long lists and long text', () => {
  const longTitle = 'An Extremely Long Routine Name For Testing'
  const longExercise = 'Single Arm Cable Lateral Raise Behind The Back'
  const lines = cardLines({
    ...base,
    title: longTitle,
    prs: [longExercise, 'Bench Press', 'Squat', 'Deadlift', 'Row'].map((exercise, i) => ({ exercise, weight_kg: 50 + i })),
    reward: {
      xp: 200, quest: true, level: 4, level_up: false,
      rank_ups: (['chest', 'lats', 'quads', 'calves'] as const).map((muscle) => ({ muscle, tier: 'Silver' })),
    },
  })
  expect(lines).toEqual([
    `${longTitle.toUpperCase().slice(0, 31)}…`, '12/4/2026', '45 MIN', '1160 KG', '3 SETS', '+200 XP', 'LEVEL 4',
    `${`${longExercise} · 50 KG`.slice(0, 31)}…`, 'Bench Press · 51 KG', 'Squat · 52 KG', '+2 MORE PRS',
    'Chest Silver', 'Lats Silver', 'Quads Silver', '+1 MORE RANK-UPS',
  ])
  for (const line of lines) expect(line.length).toBeLessThanOrEqual(32)
})
