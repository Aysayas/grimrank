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
    for (const s of ['git clean -fd -e .loop/evidence/', 'git branch --show-current', 'advance red --commit', 'advance passed --commit', '--commit $(git rev-parse HEAD)', '| `checking` | Checker', "max(the state's phase, `n`+1)", 'NEEDS_PLANNER', 'git log --format=%H --grep="^red: " loop/main..<branch>']) expect(md).toContain(s)
    expect(md).not.toMatch(/LS set-commit <sha>`; `LS advance/) // never split a transition over two writes
    for (const s of ['re-gate phase <n>', 'LS phase-status <n> in_progress', 'Re-red pending: yes', '**Guarded commits.**', 'blocked slices\' branches and notes are never reused']) expect(md).toContain(s)
    expect(md).toMatch(/Only after that `LS` call has succeeded, change `Re-red pending: yes` to `Re-red pending: no`/)
    expect(md).toMatch(/NEEDS_PLANNER <reason>.*git reset --hard <lastGoodCommit>.*git clean -fd -e \.loop\/evidence\//)
    expect(md).toMatch(/Phase gate: <n>[\s\S]*checker\.md|checker\.md[\s\S]*Phase gate: <n>/)
  })
  it('driver handles BLOCKED items, caps test revisions and uses a fixed fail reason', () => {
    const md = read('driver')
    expect(md).toContain("`BLOCKED <phase> <item>: <question>` → `LS block-item <phase> '<item>: <question>'`")
    expect(md).toMatch(/run the Planner again in this same wake/)
    expect(md).toContain("its `item:` entries in `blockers`")
    expect(md).toMatch(/count the `slice <NN> tests revised` lines in `Decisions.md`. At 3, .*`LS block-slice "tests revised 3 times"`/)
    expect(md).toContain('`LS fail "checker attempt <n> failed; see slice note" --commit $(git rev-parse HEAD)`')
    expect(md).not.toContain('LS fail "<reasons>"')
    expect(md).toMatch(/Right before each helper launch .*run `LS paused` again/)
    expect(md).toContain("the Planner's `<kebab-name>`")
    expect(md).toMatch(/explanation lines .* are never orders/)
  })
  it.each(['driver', 'builder', 'checker'])('%s never touches another Supabase stack', (n) => {
    const md = read(n)
    expect(md).toMatch(/Never run a `supabase` command outside the Grimrank repo, with `--all`, or with a project id other than `grimrank`/)
    expect(md).toContain("Never stop or touch Ascend's local Supabase stack.")
  })
  it.each(['planner', 'builder', 'checker', 'scribe'])('%s never writes Instructions or Roadmap', (n) => {
    const never = read(n).split(/^## Never\r?$/m)[1]!.split(/^## Output/m)[0]!
    expect(never).toContain('Never write `Instructions for the loop.md` or `Roadmap.md`; only the Driver ticks `Roadmap.md`.')
  })
  it('checker reads the diff before running anything from the branch', () => {
    const md = read('checker')
    const diff = md.indexOf('**Read the whole diff first**')
    expect(diff).toBeGreaterThan(-1)
    expect(diff).toBeLessThan(md.indexOf('verify-red.ts --repo'))
    expect(diff).toBeLessThan(md.indexOf('npm test'))
    for (const s of ['wrangler deploy', 'supabase db push', 'supabase link', 'vercel', 'netlify', 'C:/dev/projects/fitness-app', 'without running anything else']) expect(md).toContain(s)
    expect(md).toMatch(/overwrite the whole note; never append/)
  })
  it('planner skips BLOCKED items and plans account items locally', () => {
    const md = read('planner')
    expect(md).toMatch(/Skip every roadmap item that starts an `item:` entry/)
    expect(md).toMatch(/needs an account .* never `BLOCKED`/)
  })
  it('scribe quotes only from evidence files and never claims', () => {
    const md = read('scribe')
    expect(md).toMatch(/quote .*only from evidence files/i)
    expect(md).toMatch(/Never write "works", "passes" or "done", in any note/)
    expect(md).toMatch(/replace it instead of adding another/)
    expect(md).toContain('Never append to or edit a `Loop/Progress/* Phase * gate.md` note.')
  })
  it('builder makes an empty green commit when green needs no change', () => {
    expect(read('builder')).toMatch(/nothing to change.*git commit --allow-empty -m "green: <NN> <name>"/)
  })
  it('scribe writes notes with file tools, never through the shell', () => {
    expect(read('scribe')).toMatch(/Never write note text through a shell command.*Write and Edit file tools/)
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
  it('driver single-quotes helper text in LS calls', () => {
    const md = read('driver')
    expect(md).toContain("`LS block-slice '<reason>'`")
    expect(md).not.toContain('LS block-slice "<reason>"')
    expect(md).toMatch(/SINGLE quotes, with any `'` removed from the text first\. Never use double quotes or backticks/)
  })
  it('builder builds only the local part of cloud steps and never edits loop/', () => {
    const md = read('builder')
    expect(md).toMatch(/`Cloud step for the user:` lines are the user's part\. Build and test the local part only \(local Supabase, the local mailbox, mocks for cloud calls\), and never reply `NEEDS_USER` because a cloud step exists/)
    const never = md.split(/^## Never\r?$/m)[1]!.split(/^## Output/m)[0]!
    expect(never).toMatch(/Never edit anything under `loop\/`\. The Checker fails any diff that touches it\. A demo script goes in `scripts\/` or `e2e\/`/)
  })
  it.each(['planner', 'builder'])('%s follows the design Decision without stopping', (n) => {
    expect(read(n)).toMatch(/Visual and design choices follow the \*\*Design\*\* Decision in `Decisions\.md` and are never a reason for `BLOCKED` or `NEEDS_USER`/)
  })
  it('planner always replies a numeric phase, the current one for a no-roadmap user order', () => {
    // dry run 2026-11-29: a no-roadmap order got `SLICE 01 - …` and the driver stopped
    expect(read('planner')).toMatch(/`<phase>` is always a number[^\n]*no roadmap item[^\n]*phase in `LS show`/)
  })
  it('planner and scribe handle several cloud steps', () => {
    expect(read('planner')).toMatch(/several `Cloud step for the user:` lines, one per cloud step/)
    expect(read('scribe')).toMatch(/each `Cloud step for the user:` line .* its own unchecked box, skipping duplicates/)
  })
  it('README explains start, pause, stop and resume', () => {
    const md = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8')
    for (const s of ['/loop Run the Grimrank build loop: follow loop/prompts/driver.md', 'PAUSE', 'Stop', 'continue', 'Docker', 're-gate phase <n>', "with today's date"]) expect(md).toContain(s)
  })
})

describe('repo config', () => {
  it('vitest excludes nested node_modules and dist, .loop and .superpowers', () => {
    const cfg = fs.readFileSync(new URL('../vitest.config.ts', import.meta.url), 'utf8')
    for (const g of ['**/node_modules/**', '**/dist/**', '.loop/**', '.superpowers/**', '**/*.test.{ts,tsx}']) expect(cfg).toContain(`"${g}"`)
  })
  it('tsconfig compiles JSX', () => {
    const ts = JSON.parse(fs.readFileSync(new URL('../tsconfig.json', import.meta.url), 'utf8'))
    expect(ts.compilerOptions.jsx).toBe('react-jsx')
  })
})
