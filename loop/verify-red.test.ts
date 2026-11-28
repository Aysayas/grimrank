import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { verifyRed } from './verify-red.ts'

const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim()

// check.mjs fails at red and passes at green; a "hang" variant never exits.
function fixture() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'vr-'))
  git(repo, 'init', '-q')
  git(repo, 'config', 'user.name', 't'); git(repo, 'config', 'user.email', 't@t')
  fs.writeFileSync(path.join(repo, 'check.mjs'), 'process.exit(1)\n')
  git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'red')
  const red = git(repo, 'rev-parse', 'HEAD')
  fs.writeFileSync(path.join(repo, 'check.mjs'), 'process.exit(0)\n')
  git(repo, 'commit', '-qam', 'green')
  const green = git(repo, 'rev-parse', 'HEAD')
  return { repo, red, green }
}
const opts = (repo: string, redCommit: string, extra: Partial<Parameters<typeof verifyRed>[0]> = {}) =>
  ({ repo, redCommit, cmd: 'node', args: ['check.mjs'], outDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vr-out-')), timeoutMs: 20000, ...extra })
const worktrees = (repo: string) => git(repo, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree '))

describe('verifyRed', () => {
  it('failedAsExpected is true at the red commit', async () => {
    const { repo, red } = fixture()
    const r = await verifyRed(opts(repo, red))
    expect(r.failedAsExpected).toBe(true)
    expect(r.evidence.exitCode).toBe(1)
    expect(r.evidence.commit).toBe(red)
  })
  it('failedAsExpected is false at the green commit', async () => {
    const { repo, green } = fixture()
    const r = await verifyRed(opts(repo, green))
    expect(r.failedAsExpected).toBe(false)
    expect(r.evidence.exitCode).toBe(0)
  })
  it('failedAsExpected is false when the command times out', async () => {
    const { repo, red } = fixture()
    const r = await verifyRed(opts(repo, red, { cmd: 'node', args: ['-e', 'setTimeout(()=>{},60000)'], timeoutMs: 500 }))
    expect(r.evidence.timedOut).toBe(true)
    expect(r.failedAsExpected).toBe(false)
  })
  it('the temporary worktree is removed afterwards', async () => {
    const { repo, red } = fixture()
    await verifyRed(opts(repo, red))
    expect(worktrees(repo)).toHaveLength(1)
  })
  it('throws on an unknown commit and leaves no worktree', async () => {
    const { repo } = fixture()
    await expect(verifyRed(opts(repo, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef'))).rejects.toThrow()
    expect(worktrees(repo)).toHaveLength(1)
  })
  it('removes the worktree when the command cannot be spawned', async () => {
    const { repo, red } = fixture()
    const r = await verifyRed(opts(repo, red, { cmd: 'no-such-binary-xyz', args: [] }))
    expect(r.failedAsExpected).toBe(false) // spawn error => exitCode null, not a red proof
    expect(worktrees(repo)).toHaveLength(1)
  })
})
