import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const web = fileURLToPath(new URL('.', import.meta.url))
const read = (p: string) => readFileSync(join(web, p), 'utf8')

test('screens read progress from the database', () => {
  const src = readdirSync(join(web, 'src'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))
  for (const f of src) {
    expect(read(join('src', f)), `${f} defines no client progress copy`).not.toMatch(/\b(function|const|let|var)\s+(loadProgress|dayStreak|totalXp|tier)\b/)
  }
  expect(read('src/screens/Status.tsx')).toContain("rpc('progress'")
  expect(read('src/screens/History.tsx')).toContain("rpc('session_reward'")
  expect(existsSync(join(web, 'progress.test.ts')), 'web/progress.test.ts is deleted').toBe(false)
})
