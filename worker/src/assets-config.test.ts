import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('wrangler serves web/dist as an spa and keeps one daily cron', () => {
  // wrangler.jsonc allows // and /* */ comments and trailing commas
  const text = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')
  const config = JSON.parse(text) as {
    main: string
    assets?: { directory?: string; not_found_handling?: string }
    triggers?: { crons?: string[] }
  }
  expect(config.assets?.directory?.replace(/^\.\//, '').replace(/\/$/, '')).toBe('web/dist')
  expect(config.assets?.not_found_handling).toBe('single-page-application')
  expect(config.main).toBe('worker/src/keep-alive.ts')
  expect(config.triggers?.crons).toHaveLength(1)
  expect(config.triggers!.crons![0]).toMatch(/^\d{1,2} \d{1,2} \* \* \*$/)
})
