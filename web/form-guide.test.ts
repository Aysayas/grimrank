import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'
import { FORM_STEPS } from './src/form-steps.ts'

const root = new URL('../', import.meta.url)
const ascendOrc = 'C:/dev/projects/fitness-app/web/public/orc/'
const ourOrc = new URL('web/public/orc/', root)
const exercises = JSON.parse(readFileSync(new URL('supabase/data/exercises.json', root), 'utf8')) as {
  name: string
  movement_pattern: string
  muscles: { muscle: string; role: string }[]
}[]

test('orc layers are copied from ascend and cover every muscle', () => {
  const files = readdirSync(ascendOrc).filter(f => f.endsWith('.webp'))
  expect(files.length).toBe(30)
  for (const f of files) {
    const ours = new URL(f, ourOrc)
    expect(existsSync(ours), `${f} copied`).toBe(true)
    expect(readFileSync(ours).equals(readFileSync(ascendOrc + f)), `${f} byte-equal`).toBe(true)
  }
  const muscles = new Set(exercises.flatMap(e => e.muscles.map(m => m.muscle)))
  expect(muscles.size).toBe(18)
  for (const m of muscles) {
    const masked = ['front', 'back'].some(v => existsSync(new URL(`${v}_${m}.webp`, ourOrc)))
    expect(masked, `${m} has a mask`).toBe(true)
  }
})

test('every movement pattern has how-to steps', () => {
  expect(exercises.length).toBe(442)
  const patterns = new Set(exercises.map(e => e.movement_pattern))
  expect(patterns.size).toBe(38)
  for (const p of patterns) {
    const steps = FORM_STEPS[p] ?? []
    expect(steps.length, `${p} step count`).toBeGreaterThanOrEqual(3)
    expect(steps.length, `${p} step count`).toBeLessThanOrEqual(5)
    for (const s of steps) expect(s.trim(), `${p} step text`).not.toBe('')
  }
  for (const e of exercises) expect(FORM_STEPS[e.movement_pattern]?.length ?? 0, e.name).toBeGreaterThan(0)
})
