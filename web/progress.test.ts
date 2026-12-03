import { expect, test } from 'vitest'
import { credits, dayStreak, level, reward, sessionXp, tier, TIERS, totalXp, type MuscleMap, type ProgressSession } from './src/progress.ts'

const muscles: MuscleMap = {
  bench: [{ muscle: 'chest', role: 'direct' }, { muscle: 'front_delts', role: 'indirect' }, { muscle: 'triceps', role: 'indirect' }],
  ohp: [{ muscle: 'front_delts', role: 'direct' }, { muscle: 'side_delts', role: 'indirect' }, { muscle: 'triceps', role: 'indirect' }],
}
// Local-time ISO string, so streak dates are the browser's local dates.
const at = (month: number, day: number, hour = 10) => new Date(2026, month - 1, day, hour).toISOString()
const session = (id: string, day: number, routine: string[] | null, sets: string[]): ProgressSession =>
  ({ id, started_at: at(12, day), ended_at: at(12, day, 11), routine, sets })

test('progress computes ranks, xp, levels, rewards and streaks', () => {
  const pushA = ['bench', 'ohp']
  const s1 = session('s1', 1, pushA, ['bench', 'bench', 'ohp'])
  const s2 = session('s2', 2, pushA, ['bench'])
  const s3 = session('s3', 3, null, ['bench', 'bench', 'bench'])

  // Credit: direct 1, indirect 0.5, all 18 muscles present.
  const c = credits([s1], muscles)
  expect(Object.keys(c)).toHaveLength(18)
  expect(c).toMatchObject({ chest: 2, front_delts: 2, triceps: 1.5, side_delts: 0.5, lats: 0 })
  expect(credits([], muscles).chest).toBe(0)

  // Tiers: 1 + 5·k(k+1)/2 credited sets, unranked below 1, capped at DX.
  expect(TIERS).toHaveLength(33)
  expect(tier(0)).toBeNull()
  expect(tier(0.5)).toBeNull()
  expect(tier(1)).toBe('F')
  expect(tier(5.5)).toBe('F')
  expect(tier(6)).toBe('E')
  expect(tier(16)).toBe('D')
  expect(tier(31)).toBe('C')
  expect(tier(2640)).toBe('EX')
  expect(tier(2641)).toBe('DX')
  expect(tier(100000)).toBe('DX')

  // XP: 20 per set, +50 only when every routine exercise has a set.
  expect(sessionXp(s1)).toEqual({ xp: 110, quest: true })
  expect(sessionXp(s2)).toEqual({ xp: 20, quest: false })
  expect(sessionXp(s3)).toEqual({ xp: 60, quest: false })
  expect(sessionXp(session('e', 4, pushA, []))).toEqual({ xp: 0, quest: false })
  expect(totalXp([s1, s2, s3])).toBe(190)
  expect(totalXp([])).toBe(0)

  // Level L → L+1 takes 100·L XP.
  expect(level(0)).toEqual({ level: 1, into: 0, next: 100 })
  expect(level(99)).toEqual({ level: 1, into: 99, next: 100 })
  expect(level(100)).toEqual({ level: 2, into: 0, next: 200 })
  expect(level(110)).toEqual({ level: 2, into: 10, next: 200 })
  expect(level(299)).toEqual({ level: 2, into: 199, next: 200 })
  expect(level(300)).toEqual({ level: 3, into: 0, next: 300 })

  // Reward: ordered by ended_at, whatever the input order; rank-ups in enum order.
  const all = [s3, s2, s1]
  expect(reward(all, 's1', muscles)).toEqual({
    xp: 110, quest: true, level: 2, levelUp: true,
    rankUps: [{ muscle: 'chest', tier: 'F' }, { muscle: 'front_delts', tier: 'F' }, { muscle: 'triceps', tier: 'F' }],
  })
  expect(reward(all, 's2', muscles)).toEqual({ xp: 20, quest: false, level: 2, levelUp: false, rankUps: [] })
  // s3 takes chest from 3 to 6 credited sets: F → E.
  expect(reward(all, 's3', muscles)).toEqual({ xp: 60, quest: false, level: 2, levelUp: false, rankUps: [{ muscle: 'chest', tier: 'E' }] })

  // Day streak: calendar days from the run start; a 3-day gap keeps the run, a 4-day gap breaks it.
  const today = new Date(2026, 11, 10, 20)
  expect(dayStreak([], today)).toBe(0)
  expect(dayStreak([at(12, 10, 8)], today)).toBe(1)
  expect(dayStreak([at(12, 10, 8), at(12, 10, 18)], today)).toBe(1)
  expect(dayStreak([at(12, 4), at(12, 7), at(12, 10)], today)).toBe(7)
  expect(dayStreak([at(12, 3), at(12, 7), at(12, 10)], today)).toBe(4)
  expect(dayStreak([at(12, 7)], today)).toBe(4)
  expect(dayStreak([at(12, 6)], today)).toBe(0)
  expect(dayStreak([at(11, 28), at(12, 1)], new Date(2026, 11, 2, 9))).toBe(5)
})
