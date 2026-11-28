import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isPaused, parseState } from './state.ts'

const read = (n: string) => readFileSync(new URL(`./templates/${n}.md`, import.meta.url), 'utf8')

describe('note templates', () => {
  it('Loop State template parses', () => {
    const s = parseState(read('Loop State'))
    expect(s.phase).toBe(1)
    expect(s.slice).toBeNull()
    expect(Object.keys(s.phases)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(Object.values(s.phases).every((p) => p.status === 'not_started')).toBe(true)
  })
  it('Instructions template is not paused', () => {
    const md = read('Instructions for the loop')
    expect(isPaused(md)).toBe(false)
    expect(md).toContain('## Handled')
  })
  it('Slice template has every required heading', () => {
    const md = read('Slice')
    for (const h of ['Goal', 'Acceptance', 'Tests', 'Files expected', 'Docs checked', 'Commits', 'Checker report', 'Result', 'Verified / Assumed']) {
      expect(md).toMatch(new RegExp(`^## ${h.replace('/', '\/')}$`, 'm'))
    }
    expect(md).toContain('1. `<file>` — `<test title>`')
    expect(md).not.toMatch(/Verdict:/) // the Driver reads the newest Verdict: line; no placeholder may match
  })
  it('Decisions pins Grimrank local Supabase ports', () => {
    expect(read('Decisions')).toMatch(/project_id `grimrank` and ports 55320–55329/)
  })
  it('Decisions records the design call', () => {
    expect(read('Decisions')).toContain("**Design (user, 2026-11-29):** the loop makes the initial design itself, in Ascend's System Blue look (near-black, cyan glow, square frames, condensed uppercase headings, plain fast logging list), and never stops to ask about design. The user redesigns in Phase 7.")
  })
})
