import { describe, expect, it } from 'vitest'
import {
  StateError, advance, fail, isPaused, parseState, renderState, resumeAction,
} from './state.ts'
import type { LoopState, Step } from './state.ts'

const base = (): LoopState => ({
  version: 1, phase: 2,
  slice: { id: 's1', name: 'slice one', branch: 'loop/s1', step: 'planned', strikes: 0, lastGoodCommit: 'abc' },
  phases: { '2': { status: 'in_progress', blocked: [] } },
  lastWake: '2026-11-29T00:00:00Z', nextAction: 'write test', blockers: [],
})
const note = 'before\n\n## Machine state\n\n```json\n{}\n```\n\n## After\ntail text\n'
const at = (step: Step, strikes = 0): LoopState => {
  const s = base()
  return { ...s, slice: { ...s.slice!, step, strikes } }
}

describe('parseState', () => {
  it('round-trips through renderState', () => {
    const out = renderState(note, base())
    expect(parseState(out)).toEqual(base())
    expect(out.startsWith('before\n\n## Machine state\n\n```json\n')).toBe(true)
    expect(out.endsWith('```\n\n## After\ntail text\n')).toBe(true)
  })
  it('throws StateError on invalid JSON', () => {
    expect(() => parseState('## Machine state\n```json\n{nope\n```')).toThrow(StateError)
  })
  it('throws StateError on a missing block', () => {
    expect(() => parseState('# nothing here')).toThrow(StateError)
    expect(() => renderState('# nothing here', base())).toThrow(StateError)
  })
  it('throws StateError on version !== 1', () => {
    expect(() => parseState('## Machine state\n```json\n{"version":2}\n```')).toThrow(StateError)
  })
})

describe('parseState shape and CRLF', () => {
  const wrap = (o: unknown) => '## Machine state\n```json\n' + JSON.stringify(o) + '\n```'
  it('throws StateError when phases is missing', () => {
    const { phases: _p, ...rest } = base()
    expect(() => parseState(wrap(rest))).toThrow(StateError)
  })
  it('throws StateError when slice.step is not a valid step', () => {
    const s = base(); s.slice!.step = 'bogus' as Step
    expect(() => parseState(wrap(s))).toThrow(StateError)
  })
  it('reads a CRLF note', () => {
    const crlf = note.replace(/\n/g, '\r\n')
    expect(parseState(renderState(crlf, base()))).toEqual(base())
  })
  it('renderState keeps CRLF endings consistent', () => {
    const out = renderState(note.replace(/\n/g, '\r\n'), base())
    expect(/(?<!\r)\n/.test(out)).toBe(false)
  })
})

describe('advance', () => {
  it('allows planned→red→green→checking→passed→merged→noted', () => {
    let s = base()
    for (const to of ['red', 'green', 'checking', 'passed', 'merged', 'noted'] as Step[]) {
      s = advance(s, to)
      expect(s.slice!.step).toBe(to)
    }
  })
  it('throws StateError on planned→green and noted→planned', () => {
    expect(() => advance(base(), 'green')).toThrow(StateError)
    expect(() => advance(at('noted'), 'planned')).toThrow(StateError)
  })
  it('throws when there is no slice, and does not mutate', () => {
    expect(() => advance({ ...base(), slice: null }, 'red')).toThrow(StateError)
    const s = base(); advance(s, 'red')
    expect(s).toEqual(base())
  })
})

describe('fail', () => {
  it('sends checking back to red and adds a strike', () => {
    const r = fail(at('checking'), 'tests broke')
    expect(r.blocked).toBe(false)
    expect(r.state.slice).toMatchObject({ step: 'red', strikes: 1 })
  })
  it('blocks on the third strike', () => {
    const r = fail(at('checking', 2), 'again')
    expect(r.blocked).toBe(true)
    expect(r.state.slice).toMatchObject({ step: 'red', strikes: 3 })
    expect(r.state.phases['2']).toEqual({ status: 'gate_open', blocked: ['s1'] })
  })
  it('does not duplicate an id already in blocked', () => {
    const s = at('checking', 2); s.phases['2']!.blocked = ['s1']
    expect(fail(s, 'x').state.phases['2']!.blocked).toEqual(['s1'])
  })
  it('does not mutate its input', () => {
    const s = at('checking', 2); fail(s, 'x')
    expect(s).toEqual(at('checking', 2))
  })
  it('throws unless step is checking', () => {
    expect(() => fail(at('green'), 'x')).toThrow(StateError)
  })
})

describe('isPaused', () => {
  it.each(['PAUSE', 'pause', '  PAUSE  ', '\n\nPAUSE — back at 6'])('true for %j', (t) => {
    expect(isPaused(t)).toBe(true)
  })
  it.each(["Don't PAUSE yet", 'PAUSED', 'pauses', '', '# Notes\nPAUSE'])('false for %j', (t) => {
    expect(isPaused(t)).toBe(false)
  })
})

describe('resumeAction', () => {
  it('none without a slice', () => expect(resumeAction({ ...base(), slice: null }, 'abc')).toBe('none'))
  it('continue when tip matches', () => expect(resumeAction(base(), 'abc')).toBe('continue'))
  it('reset when differing or null', () => {
    expect(resumeAction(base(), 'zzz')).toBe('reset')
    expect(resumeAction(base(), null)).toBe('reset')
  })
})
