import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

// shortcut: line-based TOML read (section headers + `key = value`), enough for flat port keys; use a TOML parser if config grows nested inline tables
function readToml(file: string) {
  const values: Record<string, string> = {}
  let section = ''
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    const header = /^\[([^\]]+)\]$/.exec(line)
    if (header) { section = header[1]; continue }
    const kv = /^([A-Za-z0-9_]+)\s*=\s*(.+?)\s*(#.*)?$/.exec(line)
    if (kv) values[section ? `${section}.${kv[1]}` : kv[1]] = kv[2]
  }
  return values
}

test('config.toml uses project grimrank and ports 55320-55329', () => {
  const c = readToml(fileURLToPath(new URL('./config.toml', import.meta.url)))
  expect(c.project_id).toBe('"grimrank"')
  expect(c['api.port']).toBe('55321')
  expect(c['db.port']).toBe('55322')
  expect(c['studio.port']).toBe('55323')
  expect(c['local_smtp.port'] ?? c['inbucket.port']).toBe('55324') // CLI v3 names the Mailpit section local_smtp
  const ports = Object.entries(c).filter(([k]) => /(^|[._])(\w*_)?port$/.test(k))
  expect(ports.length).toBeGreaterThan(4)
  for (const [key, value] of ports) {
    expect(Number(value), key).toBeGreaterThanOrEqual(55320)
    expect(Number(value), key).toBeLessThanOrEqual(55329)
  }
})
