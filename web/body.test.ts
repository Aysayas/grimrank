import { expect, test } from 'vitest'
import { MEASUREMENTS, bodySeries, type BodyEntry } from './src/body.ts'

const entry = (day: string, o: Partial<BodyEntry>): BodyEntry =>
  ({ day, weight_kg: null, waist_cm: null, chest_cm: null, hips_cm: null, arm_cm: null, thigh_cm: null, note: null, ...o })

test('body series sorts by day, skips missing values and lists the measurements', () => {
  expect(MEASUREMENTS).toEqual([
    { key: 'waist_cm', label: 'Waist' },
    { key: 'chest_cm', label: 'Chest' },
    { key: 'hips_cm', label: 'Hips' },
    { key: 'arm_cm', label: 'Arm' },
    { key: 'thigh_cm', label: 'Thigh' },
  ])

  const entries = [
    entry('2026-03-05', { weight_kg: 80, waist_cm: 84 }),
    entry('2026-03-01', { weight_kg: 82.5 }),
    entry('2026-03-03', { waist_cm: 86, note: 'Leaner' }),
    entry('2026-02-27', { weight_kg: 83, waist_cm: 88 }),
  ]
  expect(bodySeries(entries, 'weight_kg')).toEqual([
    { day: '2026-02-27', value: 83 },
    { day: '2026-03-01', value: 82.5 },
    { day: '2026-03-05', value: 80 },
  ])
  expect(bodySeries(entries, 'waist_cm')).toEqual([
    { day: '2026-02-27', value: 88 },
    { day: '2026-03-03', value: 86 },
    { day: '2026-03-05', value: 84 },
  ])
  expect(bodySeries(entries, 'chest_cm')).toEqual([])
  expect(bodySeries([], 'weight_kg')).toEqual([])
})
