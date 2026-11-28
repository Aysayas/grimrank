export type Step = 'planned' | 'red' | 'green' | 'checking' | 'passed' | 'merged' | 'noted'
export type PhaseStatus = 'not_started' | 'in_progress' | 'gate_passed' | 'gate_open'
export type Slice = { id: string; name: string; branch: string; step: Step; strikes: number; lastGoodCommit: string | null }
export type LoopState = {
  version: 1; phase: number; slice: Slice | null
  phases: Record<string, { status: PhaseStatus; blocked: string[] }>
  lastWake: string; nextAction: string; blockers: string[]
}

export class StateError extends Error {}

export const MAX_STRIKES = 3
const ORDER: Step[] = ['planned', 'red', 'green', 'checking', 'passed', 'merged', 'noted']
// group 1 = text up to the fence, group 2 = the json body, group 3 = closing fence
const BLOCK = /(## Machine state[\s\S]*?```json\r?\n)([\s\S]*?)(\r?\n```)/

export function parseState(md: string): LoopState {
  const m = BLOCK.exec(md)
  if (!m) throw new StateError('missing "## Machine state" json block')
  let s: LoopState
  try { s = JSON.parse(m[2]!) } catch (e) { throw new StateError(`invalid state JSON: ${(e as Error).message}`) }
  if (!s || typeof s !== 'object' || s.version !== 1) throw new StateError('unsupported state version')
  const bad = checkShape(s)
  if (bad) throw new StateError(`bad state shape: ${bad}`)
  return s
}

const isStr = (v: unknown) => typeof v === 'string'
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

// returns the first problem found, or null
function checkShape(s: LoopState): string | null {
  if (typeof s.phase !== 'number') return 'phase'
  if (!isObj(s.phases) || !Object.values(s.phases).every((p) => isObj(p) && isStr(p.status) && Array.isArray(p.blocked))) return 'phases'
  const sl = s.slice
  if (sl !== null) {
    if (!isObj(sl) || !isStr(sl.id) || !isStr(sl.name) || !isStr(sl.branch)) return 'slice'
    if (!ORDER.includes(sl.step)) return 'slice.step'
    if (typeof sl.strikes !== 'number') return 'slice.strikes'
    if (sl.lastGoodCommit !== null && !isStr(sl.lastGoodCommit)) return 'slice.lastGoodCommit'
  }
  if (!isStr(s.lastWake) || !isStr(s.nextAction)) return 'lastWake/nextAction'
  if (!Array.isArray(s.blockers)) return 'blockers'
  return null
}

export function renderState(md: string, s: LoopState): string {
  if (!BLOCK.test(md)) throw new StateError('missing "## Machine state" json block')
  return md.replace(BLOCK, (_, a, _b, c) => {
    const eol = a.endsWith('\r\n') ? '\r\n' : '\n'
    return a + JSON.stringify(s, null, 2).replace(/\n/g, eol) + c
  })
}

export function advance(s: LoopState, to: Step): LoopState {
  if (!s.slice) throw new StateError('no active slice')
  if (ORDER.indexOf(to) !== ORDER.indexOf(s.slice.step) + 1) {
    throw new StateError(`illegal step ${s.slice.step} -> ${to}`)
  }
  return { ...s, slice: { ...s.slice, step: to } }
}

export function fail(s: LoopState, reason: string): { state: LoopState; blocked: boolean } {
  if (s.slice?.step !== 'checking') throw new StateError(`fail needs step 'checking' (${reason})`)
  const strikes = s.slice.strikes + 1
  const state: LoopState = { ...s, slice: { ...s.slice, step: 'red', strikes } }
  const blocked = strikes >= MAX_STRIKES
  if (blocked) {
    const key = String(s.phase)
    const p = s.phases[key] ?? { status: 'in_progress' as PhaseStatus, blocked: [] }
    state.phases = {
      ...s.phases,
      [key]: { status: 'gate_open', blocked: p.blocked.includes(s.slice.id) ? [...p.blocked] : [...p.blocked, s.slice.id] },
    }
  }
  return { state, blocked }
}

export function isPaused(instructionsMd: string): boolean {
  const first = instructionsMd.split(/\r?\n/).find((l) => l.trim() !== '')
  return first !== undefined && /^pause\b/i.test(first.trim())
}

export function resumeAction(s: LoopState, branchTip: string | null): 'continue' | 'reset' | 'none' {
  if (!s.slice) return 'none'
  return branchTip !== null && branchTip === s.slice.lastGoodCommit ? 'continue' : 'reset'
}
