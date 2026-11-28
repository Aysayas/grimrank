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
    .replace(/--(?:password|token|secret|api-key)\s+\S+/gi, (m) => m.replace(/\s+\S+$/, ' [redacted]'))
    .replace(/([\w-]*(?:key|token|secret|password|passwd)[\w-]*["']?\s*[=:]\s*["']?)[^\s"',}]+/gi, '$1[redacted]')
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
  // npm/npx: run their own CLI script under this node, so no shell and no .cmd (EINVAL) is involved.
  // Fallback (npm not found beside node): shell:true, refusing args cmd.exe could interpret.
  const cli = (o.cmd === 'npm' || o.cmd === 'npx') ? path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', `${o.cmd}-cli.js`) : null
  const viaNode = !!cli && fs.existsSync(cli)
  const useShell = WIN && !!cli && !viaNode
  if (useShell && o.args.some((a) => /["%^&|<>\r\n]/.test(a))) throw new Error(`unsafe arg for ${o.cmd}.cmd shell fallback`)
  const cmd = viaNode ? process.execPath : useShell ? `${o.cmd}.cmd` : o.cmd
  const args = viaNode ? [cli!, ...o.args] : o.args
  const child = spawn(cmd, args, { cwd: o.cwd, shell: useShell, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })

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
  const timeoutMs = Number(get('--timeout') ?? 600000)
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) { console.error('--timeout must be a positive number of ms'); process.exit(2) }
  const ev = await runCheck({ label, cmd, args, cwd: process.cwd(), timeoutMs, outDir: out })
  console.log(path.join(out, `${ev.startedAt.replace(/[:.]/g, '-')}-${label}.json`))
  process.exit(ev.timedOut ? 1 : (ev.exitCode ?? 1))
}

if (process.argv[1] && path.resolve(import.meta.filename).toLowerCase() === path.resolve(process.argv[1]).toLowerCase()) {
  await main(process.argv.slice(2))
}
