import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { enqueue, flush, pending, readCache, writeCache, type SetRow } from '../outbox.ts'
import { navigate } from '../router.ts'
import { setLine } from '../summary.ts'

type Ex = { position: number; rest_seconds: number; exercise: { id: string; name: string } }
type Active = { id: string; session_exercise: Ex[] }
type Loaded = { id: string; session_exercise: (Ex & { session_set: Omit<SetRow, 'session_id'>[] })[] }
type Cache = { active: Active | null; sets: SetRow[] }

const bySet = (a: SetRow, b: SetRow) => a.position - b.position || a.set_number - b.set_number

// Created on the Log set tap (a user gesture) so the browser lets it play later.
let audio: AudioContext | undefined
function beep() {
  if (!audio) return
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.frequency.value = 880
  gain.gain.value = 0.2
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(audio.currentTime + 0.25)
}

export function Workout() {
  const [user, setUser] = useState<string>()
  const [active, setActive] = useState<Active | null | undefined>(undefined)
  const [sets, setSets] = useState<SetRow[]>([])
  const [ops, setOps] = useState(pending)
  const [error, setError] = useState<string | null>(null)

  const sync = useCallback(async () => { await flush(); setOps(pending()) }, [])

  useEffect(() => {
    let stale = false
    ;(async () => {
      const uid = (await supabase.auth.getSession()).data.session?.user.id
      if (!uid || stale) return
      setUser(uid)
      const cached = readCache<Cache>(uid)
      if (cached) { setActive(cached.active); setSets(cached.sets) }
      await sync()
      const { data, error: err } = await supabase.from('workout_session')
        .select('id, session_exercise(position, rest_seconds, exercise(id, name), session_set(id, position, set_number, weight_kg, reps))')
        .is('ended_at', null).order('started_at', { ascending: false }).order('position', { referencedTable: 'session_exercise' })
        .limit(1).maybeSingle()
      if (stale) return
      if (err) { if (!cached) setError(err.message); return } // offline: keep showing the cached session
      const a = data as unknown as Loaded | null
      const server: SetRow[] = a ? a.session_exercise.flatMap((x) => x.session_set.map((s) => ({ ...s, session_id: a.id }))) : []
      const unsent = pending().flatMap((op) => op.kind === 'set' && op.row.session_id === a?.id && !server.some((s) => s.id === op.row.id) ? [op.row] : [])
      setActive(a && { id: a.id, session_exercise: a.session_exercise.map(({ session_set: _, ...x }) => x) })
      setSets([...server, ...unsent].sort(bySet))
    })()
    addEventListener('online', sync)
    return () => { stale = true; removeEventListener('online', sync) }
  }, [sync])

  useEffect(() => { if (user && active !== undefined) writeCache(user, { active, sets }) }, [user, active, sets])

  function logSet(position: number, weight_kg: number | null, reps: number) {
    const row = { id: crypto.randomUUID(), session_id: active!.id, position, set_number: sets.filter((s) => s.position === position).length + 1, weight_kg, reps }
    setSets([...sets, row])
    enqueue({ kind: 'set', row })
    setOps(pending())
    void sync()
  }

  function setRest(position: number, rest_seconds: number) {
    setActive({ ...active!, session_exercise: active!.session_exercise.map((x) => x.position === position ? { ...x, rest_seconds } : x) })
    enqueue({ kind: 'rest', row: { session_id: active!.id, position, rest_seconds } })
    setOps(pending())
    void sync()
  }

  // Only ends the session once every queued set reached the server, so the summary misses none.
  async function finish() {
    await sync()
    if (pending().some((op) => op.kind === 'set')) { setError('Sync sets before finishing'); return }
    const { error: err } = await supabase.from('workout_session').update({ ended_at: new Date().toISOString() }).eq('id', active!.id)
    if (err) { setError(err.message); return }
    writeCache(user!, { active: null, sets: [] })
    navigate(`/history?id=${encodeURIComponent(active!.id)}`)
  }

  const exercises = active?.session_exercise ?? []
  return (
    <main className="frame">
      <h1>WORKOUT</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {active === null && <p>No active workout.</p>}
      {active && <p className="draft" data-testid="sync-status" role="status">
        {ops.length ? `Offline · ${ops.filter((o) => o.kind === 'set').length} sets to sync` : 'Synced'}
      </p>}
      {active && (exercises.length
        ? <>
          <ol data-testid="session-exercises">{exercises.map((x) => <li key={x.position}>{x.exercise.name}</li>)}</ol>
          {exercises.map((x) => (
            <Card key={x.position} ex={x} sets={sets.filter((s) => s.position === x.position)}
              onLog={(w, r) => logSet(x.position, w, r)} onRest={(r) => setRest(x.position, r)} />
          ))}
        </>
        : <p>No exercises yet</p>)}
      {active && <button type="button" onClick={() => { setError(null); void finish() }}>Finish workout</button>}
      <p><a href="/routines">Routines</a></p>
    </main>
  )
}

function Card({ ex, sets, onLog, onRest }: { ex: Ex; sets: SetRow[]; onLog: (weight: number | null, reps: number) => void; onRest: (seconds: number) => void }) {
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [rest, setRestText] = useState(String(ex.rest_seconds))
  const [restEnd, setRestEnd] = useState<number | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => setRestText(String(ex.rest_seconds)), [ex.rest_seconds])

  useEffect(() => {
    if (restEnd === null) return
    const t = setInterval(() => {
      const n = Date.now()
      setNow(n)
      if (n >= restEnd) { clearInterval(t); beep() }
    }, 250)
    return () => clearInterval(t)
  }, [restEnd])

  function log(e: React.FormEvent) {
    e.preventDefault()
    try { audio ??= new AudioContext() } catch { /* no Web Audio: visual cue only */ }
    onLog(weight === '' ? null : Number(weight), Number(reps))
    const n = Date.now()
    setNow(n)
    setRestEnd(n + ex.rest_seconds * 1000)
  }

  const left = restEnd === null ? 0 : Math.max(0, Math.ceil((restEnd - now) / 1000))
  return (
    <section className="card" data-testid="session-exercise">
      <h2>{ex.exercise.name}</h2>
      <p><a href={`/exercises?id=${encodeURIComponent(ex.exercise.id)}`}>Form guide</a></p>
      <ol data-testid="sets">
        {sets.map((s) => <li key={s.id}>{setLine(s)}</li>)}
      </ol>
      <form onSubmit={log}>
        <label>Weight (kg)<input type="number" inputMode="decimal" min="0" step="any" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
        <label>Reps<input type="number" inputMode="numeric" min="1" step="1" required value={reps} onChange={(e) => setReps(e.target.value)} /></label>
        <button type="submit">Log set</button>
      </form>
      <label>Rest (s)<input type="number" inputMode="numeric" min="1" step="1" value={rest} onChange={(e) => setRestText(e.target.value)}
        onBlur={() => { const r = Math.round(Number(rest)); if (r > 0 && r !== ex.rest_seconds) onRest(r); else setRestText(String(ex.rest_seconds)) }} /></label>
      {restEnd !== null && <p className="draft" data-testid="rest-timer" role="timer">
        {left === 0 ? 'Rest done' : `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
      </p>}
    </section>
  )
}
