import { describe, it, expect } from 'vitest'
import fs from 'node:fs'

const read = (n: string) => fs.readFileSync(new URL(`./prompts/${n}.md`, import.meta.url), 'utf8')

describe('role prompts', () => {
  it.each(['driver', 'planner', 'builder', 'checker', 'scribe'])('%s has the four sections', (n) => {
    const md = read(n)
    for (const h of ['Inputs', 'Do', 'Never', 'Output']) expect(md).toMatch(new RegExp(`^## ${h}\r?$`, 'm'))
  })
  it('checker proves red, runs evidence, ignores the Builder', () => {
    const md = read('checker')
    expect(md).toContain('verify-red.ts')
    expect(md).toContain('evidence.ts')
    expect(md).toMatch(/never read the Builder's summary/i)
    expect(md).toMatch(/each test listed .* named .* red/i)
    expect(md).toMatch(/phase gate/i)
    expect(md).toContain('-t "<name>"')
    expect(md).toContain('untracked files under `.loop/evidence/<NN>/`')
    expect(md).toMatch(/count of `### Attempt` headings/)
    expect(md).toMatch(/test files from the slice note's Tests list/)
    expect(md).not.toContain('git diff --name-only <red>^') // a re-red commit may not touch every listed file
  })
  it('driver uses the state CLI and git rules', () => {
    const md = read('driver')
    for (const s of ['loop-state.ts', 'paused', 'resume-action', 'set-commit', '--no-ff']) expect(md).toContain(s)
    expect(md).toMatch(/never push main/i)
    expect(md).toContain('`stop: true`')
    for (const s of ['git clean -fd -e .loop/evidence/', 'git branch --show-current', 'advance red --commit', 'advance passed --commit', '--commit $(git rev-parse HEAD)', '| `checking` | Checker', 'LS set-phase <n+1>', 'NEEDS_PLANNER', 'git log --format=%H --grep="^red: " loop/main..<branch>']) expect(md).toContain(s)
    expect(md).not.toMatch(/LS set-commit <sha>`; `LS advance/) // never split a transition over two writes
    for (const s of ['re-gate phase <n>', 'LS phase-status <n> in_progress', 'Re-red pending: yes', '**Guarded commits.**', 'blocked slices\' branches and notes are never reused']) expect(md).toContain(s)
    expect(md).toMatch(/Only after that `LS` call has succeeded, change `Re-red pending: yes` to `Re-red pending: no`/)
    expect(md).toMatch(/NEEDS_PLANNER <reason>.*git reset --hard <lastGoodCommit>.*git clean -fd -e \.loop\/evidence\//)
    expect(md).toMatch(/Phase gate: <n>[\s\S]*checker\.md|checker\.md[\s\S]*Phase gate: <n>/)
  })
  it('scribe quotes only from evidence files and never claims', () => {
    const md = read('scribe')
    expect(md).toMatch(/quote .*only from evidence files/i)
    expect(md).toMatch(/Never write "works", "passes" or "done", in any note/)
    expect(md).toMatch(/replace it instead of adding another/)
  })
  it('builder cannot rewrite what the Checker reads', () => {
    const md = read('builder')
    expect(md).toContain('Never edit Goal, Acceptance or Tests in the slice note (including the `Re-red pending:` line); only the Planner writes them.')
    expect(md).toContain('NEEDS_PLANNER <reason>')
    expect(md).not.toContain('Re-red pending: no') // the Driver owns the marker
    expect(md).toMatch(/Leave any `Re-red pending:` line alone/)
    expect(md).toContain('Never make an empty commit.')
    expect(md).toMatch(/already exists in the newest `red:` commit.*reply `RED <that sha>` without committing/)
  })
  it('planner never re-gates a gate_open phase and never reuses a blocked slice', () => {
    const md = read('planner')
    expect(md).toMatch(/`gate_open` phase .* never gets `PHASE_COMPLETE` again/)
    expect(md).toContain('Replaces blocked slice <old NN>')
    expect(md).toMatch(/lines in `Blockers.md` alone don't count/)
  })
  it('README explains start, pause, stop and resume', () => {
    const md = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8')
    for (const s of ['/loop Run the Grimrank build loop: follow loop/prompts/driver.md', 'PAUSE', 'Stop', 'continue', 'Docker', 're-gate phase <n>']) expect(md).toContain(s)
  })
})
