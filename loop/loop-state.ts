// CLI over state.ts so the Driver never applies state rules from memory.
import fs from 'node:fs'
import path from 'node:path'
import { advance, fail, isPaused, parseState, renderState, resumeAction, StateError } from './state.ts'
import type { LoopState, PhaseStatus, Step } from './state.ts'

const STATUSES: PhaseStatus[] = ['not_started', 'in_progress', 'gate_passed', 'gate_open']
const USAGE = `usage: node loop/loop-state.ts [--note <Loop State.md>] <command>
  show | paused | resume-action <branchTip|none>
  start-slice <id> <name> <branch> <lastGoodCommit> | set-commit <sha> | advance <step>
  fail <reason> | block-slice <reason> | finish-slice | set-phase <n> | phase-status <n> <status> | next-action <text> | wake`

function need<T>(v: T | undefined, what: string): T {
  if (v === undefined || v === '') throw new StateError(`missing ${what}\n${USAGE}`)
  return v
}

// returns [new state to save or null, what to print]
function run(cmd: string, a: string[], s: LoopState, note: string): [LoopState | null, unknown] {
  const save = (n: LoopState): [LoopState, unknown] => [n, n]
  switch (cmd) {
    case 'show': return [null, s]
    case 'paused': return [null, isPaused(fs.readFileSync(path.join(path.dirname(note), 'Instructions for the loop.md'), 'utf8'))]
    case 'resume-action': {
      const tip = need(a[0], 'branchTip')
      return [null, resumeAction(s, tip === 'none' ? null : tip)]
    }
    case 'start-slice': {
      if (s.slice) throw new StateError(`slice ${s.slice.id} is still active (step ${s.slice.step})`)
      const [id, name, branch, commit] = [need(a[0], 'id'), need(a[1], 'name'), need(a[2], 'branch'), need(a[3], 'lastGoodCommit')]
      const key = String(s.phase)
      const p = s.phases[key] ?? { status: 'not_started' as PhaseStatus, blocked: [] }
      const phases = { ...s.phases, [key]: { ...p, status: p.status === 'not_started' ? 'in_progress' as PhaseStatus : p.status } }
      return save({ ...s, phases, slice: { id, name, branch, step: 'planned', strikes: 0, lastGoodCommit: commit } })
    }
    case 'set-commit': {
      if (!s.slice) throw new StateError('no active slice')
      return save({ ...s, slice: { ...s.slice, lastGoodCommit: need(a[0], 'sha') } })
    }
    case 'advance': return save(advance(s, need(a[0], 'step') as Step))
    case 'fail': {
      const r = fail(s, need(a.join(' '), 'reason'))
      return [r.state, r]
    }
    case 'block-slice': { // park the active slice: phase gate stays open, later work goes on
      if (!s.slice) throw new StateError('no active slice')
      const reason = need(a.join(' '), 'reason'), key = String(s.phase), id = s.slice.id
      const p = s.phases[key] ?? { status: 'in_progress' as PhaseStatus, blocked: [] }
      const blocked = p.blocked.includes(id) ? p.blocked : [...p.blocked, id]
      return save({ ...s, slice: null, phases: { ...s.phases, [key]: { status: 'gate_open', blocked } }, blockers: [...s.blockers, `${id}: ${reason}`] })
    }
    case 'finish-slice': {
      if (s.slice?.step !== 'noted') throw new StateError(`finish-slice needs step 'noted' (is ${s.slice?.step ?? 'no slice'})`)
      return save({ ...s, slice: null })
    }
    case 'set-phase': {
      if (s.slice) throw new StateError(`slice ${s.slice.id} is still active`)
      const n = need(a[0], 'n')
      if (!s.phases[n]) throw new StateError(`unknown phase ${n}`)
      return save({ ...s, phase: Number(n) })
    }
    case 'phase-status': {
      const [n, st] = [need(a[0], 'n'), need(a[1], 'status') as PhaseStatus]
      if (!s.phases[n]) throw new StateError(`unknown phase ${n}`)
      if (!STATUSES.includes(st)) throw new StateError(`unknown status ${st} (use ${STATUSES.join(', ')})`)
      return save({ ...s, phases: { ...s.phases, [n]: { ...s.phases[n]!, status: st } } })
    }
    case 'next-action': return save({ ...s, nextAction: need(a.join(' '), 'text') })
    case 'wake': return save({ ...s, lastWake: new Date().toISOString() })
    default: throw new StateError(`unknown command ${cmd || '(none)'}\n${USAGE}`)
  }
}

function main(argv: string[]) {
  const i = argv.indexOf('--note')
  let note: string
  if (i >= 0) { note = argv[i + 1] ?? ''; argv = [...argv.slice(0, i), ...argv.slice(i + 2)] }
  else note = path.join(JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url), 'utf8')).loopDir, 'Loop State.md')
  const [cmd = '', ...args] = argv
  try {
    const md = fs.readFileSync(note, 'utf8')
    const [next, out] = run(cmd, args, parseState(md), note)
    if (next) fs.writeFileSync(note, renderState(md, next)) // only reached when every rule passed
    console.log(typeof out === 'string' || typeof out === 'boolean' ? String(out) : JSON.stringify(out, null, 2))
  } catch (e) {
    console.error(`loop-state: ${(e as Error).message}`)
    process.exit(1)
  }
}

if (process.argv[1] && path.resolve(import.meta.filename).toLowerCase() === path.resolve(process.argv[1]).toLowerCase()) main(process.argv.slice(2))
