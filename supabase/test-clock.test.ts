import { expect, test } from 'vitest'
import { msPastNextHour } from './test-clock'

test('msPastNextHour waits past the next whole hour only inside the margin', () => {
  // 2030-01-13 is a Sunday.
  expect(msPastNextHour(Date.parse('2030-01-13T23:59:30Z'), 60_000)).toBe(31_000)
  expect(msPastNextHour(Date.parse('2030-01-14T00:00:05Z'), 60_000)).toBe(0)
  expect(msPastNextHour(Date.parse('2030-01-14T12:30:00Z'), 60_000)).toBe(0)
  expect(msPastNextHour(Date.parse('2030-01-14T15:59:50Z'), 20_000)).toBe(11_000)
})
