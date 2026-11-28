import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { redact, tailLines, runCheck } from './evidence.ts'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ev-'))
const run = (code: string, timeoutMs = 20000, cwd = process.cwd()) =>
  runCheck({ label: 't', cmd: 'node', args: ['-e', code], cwd, timeoutMs, outDir: tmp() })

describe('runCheck', () => {
  it('records exit code 0 and output', async () => {
    const outDir = tmp()
    const ev = await runCheck({ label: 'ok', cmd: 'node', args: ['-e', "console.log('ok')"], cwd: process.cwd(), timeoutMs: 20000, outDir })
    expect(ev.exitCode).toBe(0)
    expect(ev.outputTail).toContain('ok')
    expect(fs.readdirSync(outDir).some((f) => f.endsWith('-ok.json'))).toBe(true)
  })
  it('records a non-zero exit', async () => {
    expect((await run('process.exit(3)')).exitCode).toBe(3)
  })
  it('times out', async () => {
    const ev = await run('setTimeout(()=>{},60000)', 500)
    expect(ev.timedOut).toBe(true)
    expect(ev.exitCode).toBeNull()
  })
  it('stores redacted output', async () => {
    const outDir = tmp()
    await runCheck({ label: 'r', cmd: 'node', args: ['-e', "console.log('api_key=zzz')"], cwd: process.cwd(), timeoutMs: 20000, outDir })
    const raw = fs.readFileSync(path.join(outDir, fs.readdirSync(outDir)[0]!), 'utf8')
    expect(raw).toContain('[redacted]')
    expect(raw).not.toContain('=zzz')
  })
  it('commit is the HEAD sha in a git repo, null outside one', async () => {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    expect((await run('0')).commit).toBe(head)
    expect((await run('0', 20000, tmp())).commit).toBeNull()
  })
})

describe('npm/npx without a shell', () => {
  it('passes args with spaces and & through unchanged', { timeout: 60000 }, async () => {
    // tsc echoes unresolvable file args back in its error, which proves each arg arrived intact
    const ev = await runCheck({ label: 'a', cmd: 'npx', args: ['--no-install', 'tsc', '--ignoreConfig', 'a b.ts', 'x&y.ts', 'q"&echo INJECTED&".ts'], cwd: process.cwd(), timeoutMs: 60000, outDir: tmp() })
    expect(ev.outputTail).toContain("'a b.ts'")
    expect(ev.outputTail).toContain("'x&y.ts'")
    expect(ev.outputTail).toContain('q"&echo INJECTED&".ts')
    expect(ev.command.startsWith('npx --no-install tsc')).toBe(true)
  })
  it('npm --version runs via npm-cli.js with exit 0', { timeout: 60000 }, async () => {
    const ev = await runCheck({ label: 'n', cmd: 'npm', args: ['--version'], cwd: process.cwd(), timeoutMs: 60000, outDir: tmp() })
    expect(ev.exitCode).toBe(0)
    expect(ev.outputTail).toMatch(/\d+\.\d+\.\d+/)
  })
})

describe('tailLines', () => {
  it('keeps the last 60 of 500 lines', () => {
    const text = Array.from({ length: 500 }, (_, i) => `l${i}`).join('\n')
    const out = tailLines(text, 60).split('\n')
    expect(out).toHaveLength(60)
    expect(out[0]).toBe('l440')
    expect(out[59]).toBe('l499')
  })
})

describe('redact', () => {
  it('masks secrets', () => {
    expect(redact('SUPABASE_SERVICE_ROLE_KEY=abc123')).toBe('SUPABASE_SERVICE_ROLE_KEY=[redacted]')
    expect(redact('Authorization: Bearer eyJhbGciOi.x.y')).toBe('Authorization: Bearer [redacted]')
    expect(redact('password=hunter2')).toBe('password=[redacted]')
    expect(redact('tok eyJhbGciOi.abc_d.ef-g end')).toBe('tok [redacted] end')
    expect(redact('{"apiKey": "abc123"}')).not.toContain('abc123')
    expect(redact('"password": "x"')).not.toMatch(/: "x"/)
    expect(redact('run --password hunter2 now')).toBe('run --password [redacted] now')
    expect(redact('GITHUB_TOKEN_X=abc')).toBe('GITHUB_TOKEN_X=[redacted]')
    expect(redact('keyboard shortcuts')).toBe('keyboard shortcuts')
    expect(redact('plain text here')).toBe('plain text here')
  })
})
