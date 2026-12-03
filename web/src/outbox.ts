import { supabase } from './supabase.ts'

export type SetRow = { id: string; session_id: string; position: number; set_number: number; weight_kg: number | null; reps: number }
type RestRow = { session_id: string; position: number; rest_seconds: number }
type NewOp = { kind: 'set'; row: SetRow } | { kind: 'rest'; row: RestRow }
export type Op = NewOp & { key: string }

const KEY = 'grimrank.outbox'

export const pending = (): Op[] => JSON.parse(localStorage.getItem(KEY) ?? '[]')
const save = (ops: Op[]) => localStorage.setItem(KEY, JSON.stringify(ops))

export function enqueue(op: NewOp) {
  save([...pending(), { ...op, key: crypto.randomUUID() }])
}

// Sends queued ops in order; stops at the first failure (offline) and keeps the rest for the next try.
// shortcut: a server-rejected op also stays queued forever, add a dead-letter list if that shows up.
export async function flush() {
  for (const op of pending()) {
    let failed: unknown
    try {
      const r = op.kind === 'set'
        ? await supabase.from('session_set').upsert(op.row)
        : await supabase.from('session_exercise').update({ rest_seconds: op.row.rest_seconds }).eq('session_id', op.row.session_id).eq('position', op.row.position)
      failed = r.error
    } catch (e) { failed = e }
    if (failed) return
    save(pending().filter((x) => x.key !== op.key))
  }
}

// Last known active session per user, so the open screen survives a dropped connection.
export const readCache = <T>(user: string): T | null => JSON.parse(localStorage.getItem(`grimrank.workout.${user}`) ?? 'null')
export const writeCache = (user: string, value: unknown) => localStorage.setItem(`grimrank.workout.${user}`, JSON.stringify(value))
