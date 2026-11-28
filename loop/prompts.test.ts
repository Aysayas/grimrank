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
  })
  it('driver uses the state CLI and git rules', () => {
    const md = read('driver')
    for (const s of ['loop-state.ts', 'paused', 'resume-action', 'set-commit', '--no-ff']) expect(md).toContain(s)
    expect(md).toMatch(/never push main/i)
    expect(md).toContain('`stop: true`')
    expect(md).toMatch(/Phase gate: <n>[\s\S]*checker\.md|checker\.md[\s\S]*Phase gate: <n>/)
  })
  it('scribe quotes only from evidence files', () => {
    expect(read('scribe')).toMatch(/quote .*only from evidence files/i)
  })
  it('README explains start, pause, stop and resume', () => {
    const md = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8')
    for (const s of ['/loop Run the Grimrank build loop: follow loop/prompts/driver.md', 'PAUSE', 'Stop', 'continue', 'Docker']) expect(md).toContain(s)
  })
})
