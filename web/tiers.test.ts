import { expect, test } from 'vitest'
import { tierColor, tierFill } from './src/tiers.ts'
import { ORC_MASKS } from './src/orc.ts'
import { MUSCLES } from './src/progress.ts'

test('tier colours follow the ladder and the orc masks cover every muscle', () => {
  expect(tierColor('F')).toBe('#8d96a6')
  expect(tierColor('D')).toBe('#2f6fd6')
  expect(tierColor('S-')).toBe('#ffe14a')
  expect(tierColor('SSS+')).toBe('#ff2626')
  expect(tierColor('LR')).toBe('#ff4040')
  expect(tierColor('DX')).toBe('#ff6b6b')
  expect(tierColor(null)).toBeNull()

  const front: readonly string[] = ORC_MASKS.front
  const back: readonly string[] = ORC_MASKS.back
  expect(front).toContain('chest')
  expect(back).not.toContain('chest')
  expect(back).toContain('lats')
  expect(front).not.toContain('lats')
  for (const m of MUSCLES) expect([...front, ...back], m).toContain(m)
})

test('tier fill measures the way to the next tier', () => {
  expect(tierFill(null, 0)).toBe(0)
  expect(tierFill(null, 0.5)).toBe(0.5)
  expect(tierFill('F', 1)).toBe(0)
  expect(tierFill('E', 6)).toBe(0)
  expect(tierFill('E', 11)).toBe(0.5)
  expect(tierFill('EX', 2640)).toBeCloseTo(0.994, 3)
  expect(tierFill('DX', 2641)).toBe(1)
})
