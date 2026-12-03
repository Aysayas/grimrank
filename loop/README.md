# Grimrank build loop

Claude builds Phases 1–6 of the roadmap slice by slice: a Planner writes each slice, a Builder writes failing tests then code, an independent Checker proves the result with evidence files, and a Scribe writes it down. The Driver (your Claude Code session) runs them in turn. Design: `docs/superpowers/specs/2026-11-29-build-loop-design.md`.

## Before the loop

- [ ] Docker Desktop is running (local Supabase runs in it).
- [x] The GitHub repo `Aysayas/grimrank` exists.
- [ ] `npm install` has been run in `C:\dev\projects\grimrank`.
- [ ] Line 1 of `Loop/Instructions for the loop.md` is not `PAUSE`.

## Start

Open a Claude Code session in `C:\dev\projects\grimrank` and run:

```
/loop Run the Grimrank build loop: follow loop/prompts/driver.md
```

It wakes itself every one to two minutes and stops on its own when Phase 6's gate passes, when nothing unblocked is left, or when it needs you (an account, a secret, a decision).

## Pause, stop, resume

- **Pause (gentle):** write `PAUSE` on the first line of `C:\SecondBrain\02-Projects\Grimrank\Loop\Instructions for the loop.md`. The loop finishes its current step, writes "paused at …" into Loop State, and stops waking.
- **Stop button:** it stops only the Driver's own turn. Helpers run as background agents while the Driver sits idle, so Stop usually lands on an idle session and the running helper finishes anyway. To stop the loop, use PAUSE: the Driver checks it before every helper launch. (Found in the 2026-12-04 hard-stop test.)
- **Crash (PC restart, usage limit, killed process):** a helper can be cut off mid-edit. Merged work is already pushed; unfinished work sits on its slice branch and Loop State names the step. On resume the Driver resets the slice branch to the last recorded commit, cleans it, and redoes the step (tested 2026-12-04 with a faked cut-off Builder: a stray commit, a half edit and a stray file were all removed).
- **Resume:** remove `PAUSE`, then say `continue` in the same session, or start a new session and run the same `/loop` line. The Driver checks the slice branch against the last recorded commit and either continues or resets the branch to it and redoes the step.

## Giving orders

Write them in `Instructions for the loop.md`. That is the only place the loop takes orders from; it logs what it did with each one under `## Handled`. An order already logged there with the same text and date is not run again, so to repeat an order, write it again with today's date (e.g. `2026-12-03 re-gate phase 2`).

To retry a phase after fixing a blocker (its gate is left open when a slice is blocked or the gate fails), write `re-gate phase <n>` there. The loop sets that phase back to in progress, plans what is left in it as new slices (a blocked slice's branch and note are kept as they are, and the new slice links to it), and runs its gate again.

If the loop keeps stopping because the Planner picks a slice number that was blocked before, write an order such as `plan <item> as a new slice` there, or change the call in `Decisions`.

## Where things live

- Vault `C:\SecondBrain\02-Projects\Grimrank\Loop\`: `Loop State` (where it is), `Slices/` (one note per slice), `Progress/` (daily notes), `Decisions` (loop calls you can overrule), `Blockers` (what needs you), `Deploy checklist` (cloud steps for you).
- Vault `Roadmap.md` is ticked at each phase gate and copied to `docs/roadmap.md`.
- Repo: work on `loop/slice-NN-<name>` branches, merged into `loop/main`. Evidence of every check is in `.loop/evidence/`. The loop never touches `main` and never deploys.
- Prompts: `loop/prompts/` (driver, planner, builder, checker, scribe). State CLI: `node loop/loop-state.ts show`.
