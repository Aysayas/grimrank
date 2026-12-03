import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const root = new URL('../', import.meta.url)
const headersFile = new URL('web/public/_headers', root)
const builtHeaders = new URL('web/dist/_headers', root)

const TRACKERS = [
  'react-ga', 'react-ga4', '@vercel/analytics', '@segment/analytics-next', 'mixpanel-browser', 'posthog-js',
  '@sentry/react', '@sentry/browser', '@amplitude/analytics-browser', 'hotjar', 'react-hotjar', 'plausible-tracker',
]

// _headers: a path line, then indented "Name: value" lines that apply to it.
function headersFor(text: string, path: string) {
  const out: Record<string, string> = {}
  let current = ''
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (!/^\s/.test(line)) { current = line.trim(); continue }
    const m = line.trim().match(/^([^:]+):\s*(.*)$/)
    if (current === path && m) out[m[1].toLowerCase()] = m[2]
  }
  return out
}

test('self-only script policy ships in the build and no tracker packages or external scripts', () => {
  expect(existsSync(headersFile), 'web/public/_headers exists').toBe(true)
  const csp = headersFor(readFileSync(headersFile, 'utf8'), '/*')['content-security-policy'] ?? ''
  const directives = Object.fromEntries(
    csp.split(';').map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([name, ...values]) => [name.toLowerCase(), values]),
  )
  expect(directives['script-src']).toEqual(["'self'"])
  expect(directives['object-src']).toEqual(["'none'"])

  execSync('npm run build', { cwd: root, stdio: 'ignore' })
  expect(existsSync(builtHeaders), 'npm run build copies _headers to web/dist').toBe(true)
  expect(readFileSync(builtHeaders, 'utf8')).toBe(readFileSync(headersFile, 'utf8'))

  const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  const installed = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
  expect(installed.filter((name) => TRACKERS.includes(name))).toEqual([])

  const html = readFileSync(new URL('web/index.html', root), 'utf8')
  expect(html.match(/<script\b[^>]*\bsrc\s*=\s*["']?https?:\/\//gi) ?? []).toEqual([])
}, 120_000)
