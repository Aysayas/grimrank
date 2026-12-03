import { expect, test } from 'vitest'
import { durationMinutes, prs, volume } from './src/summary.ts'

test('summary computes volume, duration and PRs', () => {
  // Volume: weight × reps, bodyweight sets add 0.
  expect(volume([
    { weight_kg: 60, reps: 8 }, { weight_kg: 60, reps: 8 }, { weight_kg: 40, reps: 5 }, { weight_kg: null, reps: 12 },
  ])).toBe(1160)
  expect(volume([{ weight_kg: 62.5, reps: 2 }])).toBe(125)
  expect(volume([])).toBe(0)

  // Duration: whole minutes, rounded down.
  expect(durationMinutes('2026-12-04T10:00:00Z', '2026-12-04T10:45:59Z')).toBe(45)
  expect(durationMinutes('2026-12-04T10:00:00Z', '2026-12-04T10:00:59Z')).toBe(0)
  expect(durationMinutes('2026-12-04T10:00:00Z', '2026-12-04T11:01:00Z')).toBe(61)

  // PRs: heaviest this session strictly above the heaviest earlier weighted set;
  // no earlier weighted set (never done, or bodyweight only) is not a PR.
  const earlier = [
    { exercise: 'bench', weight_kg: 60, reps: 8 },
    { exercise: 'bench', weight_kg: 55, reps: 10 },
    { exercise: 'ohp', weight_kg: 40, reps: 5 },
    { exercise: 'dip', weight_kg: null, reps: 12 },
  ]
  const current = [
    { exercise: 'bench', weight_kg: 50, reps: 10 },
    { exercise: 'bench', weight_kg: 65, reps: 5 },
    { exercise: 'ohp', weight_kg: 40, reps: 6 },
    { exercise: 'dip', weight_kg: 10, reps: 8 },
    { exercise: 'squat', weight_kg: 100, reps: 5 },
    { exercise: 'pullup', weight_kg: null, reps: 8 },
  ]
  expect(prs(current, earlier)).toEqual([{ exercise: 'bench', weight_kg: 65 }])
  expect(prs(current, [])).toEqual([])
  expect(prs([{ exercise: 'ohp', weight_kg: 40.5, reps: 1 }], earlier)).toEqual([{ exercise: 'ohp', weight_kg: 40.5 }])
})
