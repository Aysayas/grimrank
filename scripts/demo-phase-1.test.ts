import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repo = fileURLToPath(new URL('..', import.meta.url))
const DEMO_TITLE = 'phase 1 demo: a stranger signs up, resets the password through the local mailbox and lands on the empty status screen'

// Runs the demo as the user would; needs the local stack running (npx supabase start).
function runDemo(extraEnv: Record<string, string> = {}) {
  const r = spawnSync('npm run demo:phase-1', {
    cwd: repo,
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, ...extraEnv },
    timeout: 170_000,
  })
  return { code: r.status, output: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

test('demo:phase-1 runs the phase 1 demo and passes against local', () => {
  const { code, output } = runDemo()
  expect(code, output).toBe(0)
  expect(output).toContain(DEMO_TITLE)
  expect(output).toMatch(/\b1 passed\b/)
}, 180_000)

test('demo:phase-1 exits non-zero when the local mailbox is unreachable', () => {
  const { code, output } = runDemo({ DEMO_MAILPIT_URL: 'http://127.0.0.1:9' })
  expect(code).not.toBe(0)
  expect(code).not.toBeNull()
  expect(output).toContain(DEMO_TITLE)
  expect(output).toMatch(/\b1 failed\b/)
}, 180_000)
