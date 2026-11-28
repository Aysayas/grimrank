import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { runCheck } from './evidence.ts'
import type { Evidence } from './evidence.ts'

const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

const norm = (f: string) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') // checkout may convert line endings

export async function verifyRed(o: { repo: string; redCommit: string; cmd: string; args: string[]; outDir: string; timeoutMs: number }): Promise<{ evidence: Evidence; failedAsExpected: boolean }> {
  const repo = path.resolve(o.repo)
  const sha7 = git(repo, 'rev-parse', '--verify', `${o.redCommit}^{commit}`).slice(0, 7) // throws on an unknown commit
  const wt = path.join(repo, '.loop', 'tmp', `red-${sha7}-${crypto.randomBytes(4).toString('hex')}`)
  const link = path.join(wt, 'node_modules')
  let linked = false
  try {
    fs.mkdirSync(path.dirname(wt), { recursive: true })
    git(repo, 'worktree', 'add', '--detach', wt, o.redCommit) // throws on an unknown commit
    const lock = path.join(wt, 'package-lock.json')
    if (fs.existsSync(path.join(wt, 'package.json'))) {
      const repoLock = path.join(repo, 'package-lock.json'), repoModules = path.join(repo, 'node_modules')
      if (fs.existsSync(repoModules) && fs.existsSync(lock) && fs.existsSync(repoLock) && norm(lock) === norm(repoLock)) {
        fs.symlinkSync(repoModules, link, 'junction') // same lockfile: reuse installed deps
        linked = true
      } else {
        const install = await runCheck({ label: `red-${sha7}-install`, cmd: 'npm', args: ['ci'], cwd: wt, timeoutMs: o.timeoutMs, outDir: o.outDir })
        if (install.exitCode !== 0 || install.timedOut) return { evidence: install, failedAsExpected: false }
      }
    }
    const evidence = await runCheck({ label: `red-${sha7}`, cmd: o.cmd, args: o.args, cwd: wt, timeoutMs: o.timeoutMs, outDir: o.outDir })
    // exitCode null = spawn error, never a red proof
    return { evidence, failedAsExpected: evidence.exitCode !== null && evidence.exitCode !== 0 && !evidence.timedOut }
  } finally {
    if (linked) { try { fs.unlinkSync(link) } catch { /* best effort */ } } // unlink the junction, never delete its target
    try { git(repo, 'worktree', 'remove', '--force', wt) } catch { /* never created */ }
    try { git(repo, 'worktree', 'prune') } catch { /* best effort */ }
  }
}

async function main(argv: string[]) {
  const sep = argv.indexOf('--')
  const flags = sep < 0 ? argv : argv.slice(0, sep)
  const [cmd, ...args] = sep < 0 ? [] : argv.slice(sep + 1)
  const get = (f: string) => { const i = flags.indexOf(f); return i < 0 ? undefined : flags[i + 1] }
  const repo = get('--repo'), commit = get('--commit'), out = get('--out')
  if (!repo || !commit || !out || !cmd) {
    console.error('usage: node loop/verify-red.ts --repo <dir> --commit <sha> --out <dir> [--timeout <ms>] -- <cmd> <args...>')
    process.exit(2)
  }
  const timeoutMs = Number(get('--timeout') ?? 600000)
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) { console.error('--timeout must be a positive number of ms'); process.exit(2) }
  const r = await verifyRed({ repo, redCommit: commit, cmd, args, outDir: out, timeoutMs })
  console.log(`${r.failedAsExpected ? 'RED PROVEN' : 'NOT RED'}: ${r.evidence.label} exit=${r.evidence.exitCode} timedOut=${r.evidence.timedOut}`)
  process.exit(r.failedAsExpected ? 0 : 1)
}

if (process.argv[1] && path.resolve(import.meta.filename).toLowerCase() === path.resolve(process.argv[1]).toLowerCase()) {
  await main(process.argv.slice(2))
}
