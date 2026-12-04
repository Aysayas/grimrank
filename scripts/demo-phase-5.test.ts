import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repo = fileURLToPath(new URL('..', import.meta.url))
const DEMO_TITLE = 'phase 5 demo: log a day of meals (barcode, generic, custom) next to a workout, plus a weigh-in and measurements'

// Runs the demo as the user would; needs the local stack running (npx supabase start); tests run one after the other (dev server port 55330 is strict).
function runDemo(extraEnv: Record<string, string> = {}) {
  const r = spawnSync('npm run demo:phase-5', {
    cwd: repo,
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, ...extraEnv },
    timeout: 170_000,
  })
  return { code: r.status, output: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

test('demo:phase-5 runs the phase 5 demo and passes against local', () => {
  const { code, output } = runDemo()
  expect(code, output).toBe(0)
  expect(output).toContain(DEMO_TITLE)
  expect(output).toMatch(/\b1 passed\b/)
}, 180_000)

test('demo:phase-5 exits non-zero when the day has no workout', () => {
  const { code, output } = runDemo({ DEMO_SKIP_WORKOUT: '1' })
  expect(code).not.toBe(0)
  expect(code).not.toBeNull()
  expect(output).toContain(DEMO_TITLE)
  expect(output).toMatch(/\b1 failed\b/)
}, 180_000)
