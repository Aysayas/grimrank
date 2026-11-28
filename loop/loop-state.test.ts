import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const tpl = (n: string) => fs.readFileSync(new URL(`./templates/${n}.md`, import.meta.url), 'utf8')
const cli = path.join(import.meta.dirname, 'loop-state.ts')

function setup(stateMd = tpl('Loop State'), instr = tpl('Instructions for the loop')) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-'))
  const note = path.join(dir, 'Loop State.md')
  fs.writeFileSync(note, stateMd)
  fs.writeFileSync(path.join(dir, 'Instructions for the loop.md'), instr)
  const run = (...a: string[]) => {
    const r = spawnSync(process.execPath, [cli, '--note', note, ...a], { encoding: 'utf8' })
    return { code: r.status, out: r.stdout, err: r.stderr }
  }
  const json = (...a: string[]) => {
    const r = run(...a)
    expect(r.code, r.err).toBe(0)
    return JSON.parse(r.out)
  }
  return { note, run, json }
}

describe('loop-state CLI', () => {
  it('runs a slice from start to finish', () => {
    const { json } = setup()
    let s = json('start-slice', '01', 'repo init', 'loop/slice-01-repo-init', 'abc123')
    expect(s.slice).toEqual({ id: '01', name: 'repo init', branch: 'loop/slice-01-repo-init', step: 'planned', strikes: 0, lastGoodCommit: 'abc123' })
    expect(s.phases['1'].status).toBe('in_progress')
    for (const step of ['red', 'green', 'checking', 'passed', 'merged', 'noted']) s = json('advance', step)
    expect(s.slice.step).toBe('noted')
    expect(json('set-commit', 'def456').slice.lastGoodCommit).toBe('def456')
    expect(json('finish-slice').slice).toBeNull()
    expect(json('show').slice).toBeNull() // persisted
  })

  it('blocks after three fails with no other call', () => {
    const { json, run } = setup()
    json('start-slice', '02', 'x', 'loop/slice-02-x', 'abc')
    json('advance', 'red') // fail() returns the slice to red, so later rounds start there
    let r: { blocked: boolean; state: { slice: { id: string; strikes: number }; blockers: string[]; phases: Record<string, { status: string; blocked: string[] }> } } | undefined
    for (let i = 0; i < 3; i++) {
      json('advance', 'green'); json('advance', 'checking')
      r = json('fail', `reason ${i}`, '--commit', `ev${i}`)
      expect(r!.blocked).toBe(i === 2)
    }
    const s = json('show')
    expect(s).toEqual(r!.state)
    expect(s.slice).toBeNull() // the record is in blockers and phases[n].blocked
    expect(s.phases['1']).toEqual({ status: 'gate_open', blocked: ['02'] })
    expect(s.blockers).toEqual(['02: 3 strikes: reason 2'])
    expect(run('resume-action', 'abc').out.trim()).toBe('none')
    expect(json('start-slice', '03', 'y', 'loop/slice-03-y', 'def').slice.id).toBe('03')
  })

  it('a struck-out slice stays cleared after the phase changes', () => {
    const { json, run } = setup()
    json('start-slice', '02', 'x', 'loop/slice-02-x', 'abc')
    json('advance', 'red')
    for (let i = 0; i < 3; i++) { json('advance', 'green'); json('advance', 'checking'); json('fail', `r${i}`) }
    expect(json('set-phase', '2').phase).toBe(2)
    expect(run('resume-action', 'abc').out.trim()).toBe('none')
    expect(json('start-slice', '05', 'y', 'loop/slice-05-y', 'def').slice).toMatchObject({ id: '05', step: 'planned' })
    expect(json('show').phases['2'].status).toBe('in_progress')
    json('advance', 'red', '--commit', 'r5') // sanity: the new slice is the live one
    expect(json('show').phases['1']).toEqual({ status: 'gate_open', blocked: ['02'] })
    expect(json('phase-status', '1', 'in_progress').phases['1']).toEqual({ status: 'in_progress', blocked: [] }) // re-gate
  })

  it('start-slice rejects a badly named branch', () => {
    const { run, note } = setup()
    const before = fs.readFileSync(note, 'utf8')
    for (const b of ['main', 'loop/main', 'loop/slice-1-x', 'loop/slice-01-Bad_Name']) {
      const r = run('start-slice', '01', 'x', b, 'abc')
      expect(r.code, b).not.toBe(0)
      expect(r.err).toMatch(/must match/)
    }
    const r = run('start-slice', '01', 'x', 'loop/slice-02-x', 'abc')
    expect(r.code).not.toBe(0)
    expect(r.err).toMatch(/does not match slice id 01/)
    expect(fs.readFileSync(note, 'utf8')).toBe(before)
  })

  it('advance --commit sets step and lastGoodCommit in one write', () => {
    const { json, note } = setup()
    json('start-slice', '01', 'a', 'loop/slice-01-a', 'abc')
    expect(json('advance', 'red', '--commit', 'r3d').slice).toMatchObject({ step: 'red', lastGoodCommit: 'r3d' })
    expect(json('show').slice).toMatchObject({ step: 'red', lastGoodCommit: 'r3d' })
    expect(fs.existsSync(`${note}.tmp`)).toBe(false)
  })

  it('block-slice parks a NEEDS_USER slice', () => {
    const { json } = setup()
    json('start-slice', '04', 'z', 'loop/slice-04-z', 'abc')
    const b = json('block-slice', 'needs a key')
    expect(b.slice).toBeNull()
    expect(b.phases['1']).toEqual({ status: 'gate_open', blocked: ['04'] })
    expect(b.blockers).toEqual(['04: needs a key'])
  })

  it('block-item parks a Planner BLOCKED item and re-gate clears only that phase', () => {
    const { json, run } = setup()
    let s = json('block-item', '1', 'New Supabase project: which region?')
    expect(s.phases['1']).toEqual({ status: 'gate_open', blocked: [] })
    expect(s.blockers).toEqual(['item: New Supabase project: which region? · phase 1'])
    json('start-slice', '04', 'z', 'loop/slice-04-z', 'abc')
    json('block-slice', 'needs a key')
    json('block-item', '2', 'Guilds: max size?')
    expect(run('block-item', '9', 'x: y').code).not.toBe(0)
    s = json('phase-status', '1', 'in_progress') // re-gate phase 1
    expect(s.phases['1']).toEqual({ status: 'in_progress', blocked: [] })
    expect(s.blockers).toEqual(['04: needs a key', 'item: Guilds: max size? · phase 2'])
    expect(json('phase-status', '2', 'gate_open').blockers).toHaveLength(2) // only in_progress clears
  })

  it('refuses start-slice while a slice is active', () => {
    const { json, run } = setup()
    json('start-slice', '01', 'a', 'loop/slice-01-a', 'abc')
    const r = run('start-slice', '02', 'b', 'loop/slice-02-b', 'abc')
    expect(r.code).not.toBe(0)
    expect(r.err).toMatch(/active/)
    expect(run('finish-slice').code).not.toBe(0) // only from 'noted'
  })

  it('exits non-zero on an invalid note and leaves it unchanged', () => {
    const bad = tpl('Loop State').replace('"version": 1,', '"version": 1,,')
    const { note, run } = setup(bad)
    const r = run('advance', 'red')
    expect(r.code).not.toBe(0)
    expect(r.err).toMatch(/invalid state JSON/)
    expect(fs.readFileSync(note, 'utf8')).toBe(bad)
    expect(fs.existsSync(`${note}.tmp`)).toBe(false)
  })

  it('reports paused from the Instructions note', () => {
    expect(setup().run('paused').out.trim()).toBe('false')
    const p = setup(undefined, 'PAUSE\n\n## Handled\n').run('paused')
    expect(p.code).toBe(0)
    expect(p.out.trim()).toBe('true')
  })

  it('answers resume-action, next-action, phase-status and wake', () => {
    const { json, run } = setup()
    expect(run('resume-action', 'none').out.trim()).toBe('none')
    json('start-slice', '01', 'a', 'loop/slice-01-a', 'abc')
    expect(run('resume-action', 'abc').out.trim()).toBe('continue')
    expect(run('resume-action', 'zzz').out.trim()).toBe('reset')
    expect(run('resume-action', 'none').out.trim()).toBe('reset')
    expect(json('next-action', 'run the Builder').nextAction).toBe('run the Builder')
    expect(json('phase-status', '2', 'gate_passed').phases['2'].status).toBe('gate_passed')
    expect(run('phase-status', '2', 'bogus').code).not.toBe(0)
    expect(Date.parse(json('wake').lastWake)).toBeGreaterThan(Date.now() - 60000)
  })
})
