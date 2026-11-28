// CLI over state.ts so the Driver never applies state rules from memory.
import fs from 'node:fs'
import path from 'node:path'
import { advance, fail, isPaused, parseState, renderState, resumeAction, StateError } from './state.ts'
import type { LoopState, PhaseStatus, Step } from './state.ts'

const STATUSES: PhaseStatus[] = ['not_started', 'in_progress', 'gate_passed', 'gate_open']
const USAGE = `usage: node loop/loop-state.ts [--note <Loop State.md>] <command>
  show | paused | resume-action <branchTip|none>
  start-slice <id> <name> <branch> <lastGoodCommit> | set-commit <sha> | advance <step> [--commit <sha>]
  fail <reason> [--commit <sha>] | block-slice <reason> | block-item <phase> <item: question> | finish-slice | set-phase <n> | phase-status <n> <status> | next-action <text> | wake`

function need<T>(v: T | undefined, what: string): T {
  if (v === undefined || v === '') throw new StateError(`missing ${what}\n${USAGE}`)
  return v
}

const BRANCH = /^loop\/slice-\d{2}-[a-z0-9-]+$/

// splits off an optional `--commit <sha>`
function commitFlag(a: string[]): [string[], string | undefined] {
  const i = a.indexOf('--commit')
  return i < 0 ? [a, undefined] : [[...a.slice(0, i), ...a.slice(i + 2)], need(a[i + 1], 'commit sha')]
}
const withCommit = (s: LoopState, sha: string | undefined): LoopState => (sha && s.slice ? { ...s, slice: { ...s.slice, lastGoodCommit: sha } } : s)

// `item: <item>: <question> · phase <n>`: the Planner skips the item, re-gate of phase n removes the entry
const phaseTag = (n: string) => ` · phase ${n}`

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
      if (!BRANCH.test(branch)) throw new StateError(`branch ${branch} must match loop/slice-NN-<kebab-name>`)
      if (!branch.startsWith(`loop/slice-${id}-`)) throw new StateError(`branch ${branch} does not match slice id ${id}`)
      const key = String(s.phase)
      const p = s.phases[key] ?? { status: 'not_started' as PhaseStatus, blocked: [] }
      const phases = { ...s.phases, [key]: { ...p, status: p.status === 'not_started' ? 'in_progress' as PhaseStatus : p.status } }
      return save({ ...s, phases, slice: { id, name, branch, step: 'planned', strikes: 0, lastGoodCommit: commit } })
    }
    case 'set-commit': {
      if (!s.slice) throw new StateError('no active slice')
      return save({ ...s, slice: { ...s.slice, lastGoodCommit: need(a[0], 'sha') } })
    }
    case 'advance': { // --commit sets lastGoodCommit in the same write, so a stop can't split the pair
      const [rest, sha] = commitFlag(a)
      return save(withCommit(advance(s, need(rest[0], 'step') as Step), sha))
    }
    case 'fail': { // at MAX_STRIKES state.ts blocks the phase; the blocker is recorded in the same write
      const [rest, sha] = commitFlag(a)
      const reason = need(rest.join(' '), 'reason')
      const r = fail(s, reason)
      // struck out: the record lives in blockers and phases[n].blocked, so the slice is cleared like block-slice
      const state = r.blocked ? { ...r.state, slice: null, blockers: [...r.state.blockers, `${s.slice!.id}: 3 strikes: ${reason}`] } : withCommit(r.state, sha)
      return [state, { state, blocked: r.blocked }]
    }
    case 'block-slice': { // NEEDS_USER: park the active slice; phase gate stays open, later work goes on
      if (!s.slice) throw new StateError('no active slice')
      const reason = need(a.join(' '), 'reason'), key = String(s.phase), id = s.slice.id
      const p = s.phases[key] ?? { status: 'in_progress' as PhaseStatus, blocked: [] }
      const blocked = p.blocked.includes(id) ? p.blocked : [...p.blocked, id]
      return save({ ...s, slice: null, phases: { ...s.phases, [key]: { status: 'gate_open', blocked } }, blockers: [...s.blockers, `${id}: ${reason}`] })
    }
    case 'block-item': { // Planner BLOCKED: the item never gets a slice, so it is parked in blockers and the gate stays open
      const n = need(a[0], 'phase'), text = need(a.slice(1).join(' '), 'item: question')
      if (!s.phases[n]) throw new StateError(`unknown phase ${n}`)
      return save({ ...s, phases: { ...s.phases, [n]: { ...s.phases[n]!, status: 'gate_open' } }, blockers: [...s.blockers, `item: ${text}${phaseTag(n)}`] })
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
      // back to in_progress = the user cleared the blockers (re-gate), so the blocked list and the phase's item: entries go too
      const regate = st === 'in_progress'
      const blocked = regate ? [] : s.phases[n]!.blocked
      const blockers = regate ? s.blockers.filter((b) => !(b.startsWith('item: ') && b.endsWith(phaseTag(n)))) : s.blockers
      return save({ ...s, phases: { ...s.phases, [n]: { status: st, blocked } }, blockers })
    }
    case 'next-action': return save({ ...s, nextAction: need(a.join(' '), 'text') })
    case 'wake': return save({ ...s, lastWake: new Date().toISOString() })
    default: throw new StateError(`unknown command ${cmd || '(none)'}\n${USAGE}`)
  }
}

function main(argv: string[]) {
  const i = argv.indexOf('--note')
  let note = i >= 0 ? argv[i + 1] ?? '' : ''
  if (i >= 0) argv = [...argv.slice(0, i), ...argv.slice(i + 2)]
  const [cmd = '', ...args] = argv
  try {
    if (i < 0) note = path.join(JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url), 'utf8')).loopDir, 'Loop State.md')
    const md = fs.readFileSync(note, 'utf8')
    const [next, out] = run(cmd, args, parseState(md), note)
    if (next) { // only reached when every rule passed; tmp + rename so a stop mid-write can't truncate the note
      fs.writeFileSync(`${note}.tmp`, renderState(md, next))
      fs.renameSync(`${note}.tmp`, note)
    }
    console.log(typeof out === 'string' || typeof out === 'boolean' ? String(out) : JSON.stringify(out, null, 2))
  } catch (e) {
    console.error(`loop-state: ${(e as Error).message}`)
    process.exit(1)
  }
}

if (process.argv[1] && path.resolve(import.meta.filename).toLowerCase() === path.resolve(process.argv[1]).toLowerCase()) main(process.argv.slice(2))
