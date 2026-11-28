import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export type Evidence = {
  label: string; command: string; cwd: string; commit: string | null
  exitCode: number | null; timedOut: boolean; startedAt: string; durationMs: number; outputTail: string
}

const TAIL = 60 // matches loop/config.json evidenceTailLines
const WIN = process.platform === 'win32'

export function redact(text: string): string {
  return text
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/((?:key|token|secret|password|passwd|api_key)\s*[=:]\s*)\S+/gi, '$1[redacted]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[redacted]')
}

export function tailLines(text: string, n: number): string {
  return text.split(/\r?\n/).slice(-n).join('\n')
}

function headSha(cwd: string): string | null {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return null }
}

export async function runCheck(o: { label: string; cmd: string; args: string[]; cwd: string; timeoutMs: number; outDir: string }): Promise<Evidence> {
  const startedAt = new Date().toISOString()
  const t0 = Date.now()
  // Node refuses to spawn .cmd files without a shell (EINVAL), so npm/npx on Windows run via
  // shell:true with every arg double-quoted. Everything else spawns with no shell.
  // shortcut: quoting only escapes `"`; fine for loop-authored args, not for untrusted input.
  const cmdShim = WIN && (o.cmd === 'npm' || o.cmd === 'npx')
  const cmd = cmdShim ? `${o.cmd}.cmd` : o.cmd
  const args = cmdShim ? o.args.map((a) => `"${a.replace(/"/g, '\\"')}"`) : o.args
  const child = spawn(cmd, args, { cwd: o.cwd, shell: cmdShim, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })

  let out = ''
  child.stdout.on('data', (d) => { out += d })
  child.stderr.on('data', (d) => { out += d })

  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    if (WIN && child.pid) { try { execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) } catch { /* already gone */ } }
    else child.kill('SIGKILL')
  }, o.timeoutMs)

  const exitCode = await new Promise<number | null>((resolve) => {
    child.on('error', (e) => { out += `spawn error: ${e.message}\n`; resolve(null) })
    child.on('close', (code) => resolve(code))
  })
  clearTimeout(timer)

  const ev: Evidence = {
    label: o.label,
    command: redact([o.cmd, ...o.args].join(' ')),
    cwd: o.cwd,
    commit: headSha(o.cwd),
    exitCode: timedOut ? null : exitCode,
    timedOut,
    startedAt,
    durationMs: Date.now() - t0,
    outputTail: redact(tailLines(out, TAIL)),
  }
  fs.mkdirSync(o.outDir, { recursive: true })
  const safe = startedAt.replace(/[:.]/g, '-')
  fs.writeFileSync(path.join(o.outDir, `${safe}-${o.label}.json`), JSON.stringify(ev, null, 2))
  return ev
}

async function main(argv: string[]) {
  const sep = argv.indexOf('--')
  const flags = sep < 0 ? argv : argv.slice(0, sep)
  const [cmd, ...args] = sep < 0 ? [] : argv.slice(sep + 1)
  const get = (f: string) => { const i = flags.indexOf(f); return i < 0 ? undefined : flags[i + 1] }
  const label = get('--label'), out = get('--out')
  if (!label || !out || !cmd) {
    console.error('usage: node loop/evidence.ts --label <label> --out <dir> [--timeout <ms>] -- <cmd> <args...>')
    process.exit(2)
  }
  const ev = await runCheck({ label, cmd, args, cwd: process.cwd(), timeoutMs: Number(get('--timeout') ?? 600000), outDir: out })
  console.log(path.join(out, `${ev.startedAt.replace(/[:.]/g, '-')}-${label}.json`))
  process.exit(ev.timedOut ? 1 : (ev.exitCode ?? 1))
}

if (process.argv[1] && path.resolve(import.meta.filename).toLowerCase() === path.resolve(process.argv[1]).toLowerCase()) {
  await main(process.argv.slice(2))
}
