import { execSync } from 'node:child_process'
import { webcrypto } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'

// Local stack keys are read at run time and only passed to the dev server's environment.
const status = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => [m[1], m[2]]),
) as Record<string, string>

// A throwaway VAPID public key for the dev server, made at config load and never written to disk.
const vapid = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const vapidPublicKey = Buffer.from(await webcrypto.subtle.exportKey('raw', vapid.publicKey)).toString('base64url')

export default defineConfig({
  testDir: 'e2e',
  // Parallel workers share one dev server and one local Supabase; on 2026-12-04 the suite failed twice in parallel and passed serially (159 s vs ~130 s).
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:55330' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:55330',
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: status.API_URL ?? '', VITE_SUPABASE_PUBLISHABLE_KEY: status.ANON_KEY ?? '', VITE_VAPID_PUBLIC_KEY: vapidPublicKey },
  },
})
