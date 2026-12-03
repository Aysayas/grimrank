import { execSync } from 'node:child_process'
import { defineConfig, devices } from '@playwright/test'

// Local stack keys are read at run time and only passed to the dev server's environment.
const status = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => [m[1], m[2]]),
) as Record<string, string>

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:55330' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:55330',
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: status.API_URL ?? '', VITE_SUPABASE_PUBLISHABLE_KEY: status.ANON_KEY ?? '' },
  },
})
