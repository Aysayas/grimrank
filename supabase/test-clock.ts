import { execSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'

const HOUR = 3_600_000

// Every date edge the tests can cross is a whole UTC hour; wait until 1 s past the next one if it is within the margin.
export function msPastNextHour(nowMs: number, marginMs: number): number {
  const untilHour = HOUR - (nowMs % HOUR)
  return untilHour > marginMs ? 0 : untilHour + 1_000
}

// Database clock in ms (motivation/progress use the database now(), not the host clock).
function dbNowMs(): number {
  const out = execSync(`docker exec supabase_db_grimrank psql -U postgres -tAc "select (extract(epoch from now()) * 1000)::bigint"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  const ms = Number(out)
  if (!Number.isFinite(ms)) throw new Error(`database time unreadable: ${out}`)
  return ms
}

// Waits until the next whole UTC hour is more than `marginMs` away, then returns the database time.
export async function clearOfHour(marginMs: number): Promise<number> {
  await sleep(msPastNextHour(dbNowMs(), marginMs))
  return dbNowMs()
}
