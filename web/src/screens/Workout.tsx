import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { enqueue, flush, pending, readCache, writeCache, type SetRow } from '../outbox.ts'
import { navigate } from '../router.ts'
import { setLine } from '../summary.ts'
import { Sky } from '../holo.tsx'

type Ex = { position: number; rest_seconds: number; exercise: { id: string; name: string } }
type Active = { id: string; routine_id?: string | null; session_exercise: Ex[] }
type Loaded = { id: string; routine_id: string | null; session_exercise: (Ex & { session_set: Omit<SetRow, 'session_id'>[] })[] }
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
        .select('id, routine_id, session_exercise(position, rest_seconds, exercise(id, name), session_set(id, position, set_number, weight_kg, reps))')
        .is('ended_at', null).order('started_at', { ascending: false }).order('position', { referencedTable: 'session_exercise' })
        .limit(1).maybeSingle()
      if (stale) return
      if (err) { if (!cached) setError(err.message); return } // offline: keep showing the cached session
      const a = data as unknown as Loaded | null
      const server: SetRow[] = a ? a.session_exercise.flatMap((x) => x.session_set.map((s) => ({ ...s, session_id: a.id }))) : []
      const unsent = pending().flatMap((op) => op.kind === 'set' && op.row.session_id === a?.id && !server.some((s) => s.id === op.row.id) ? [op.row] : [])
      setActive(a && { id: a.id, routine_id: a.routine_id, session_exercise: a.session_exercise.map(({ session_set: _, ...x }) => x) })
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
    try { sessionStorage.setItem('grimrank:celebrate', active!.id) } catch { /* never block navigation */ }
    navigate(`/history?id=${encodeURIComponent(active!.id)}`)
  }

  const exercises = active?.session_exercise ?? []
  const reps = sets.reduce((n, x) => n + x.reps, 0)
  const kg = sets.reduce((n, x) => n + (x.weight_kg ?? 0) * x.reps, 0)
  const toSync = ops.filter((o) => o.kind === 'set').length
  return (
    <div className="holo train workout">
      <Sky scene={2} />
      <header className="holo-top">
        <h1>WORKOUT</h1>
        {active && <span className="sync" data-testid="sync-status" role="status" data-offline={ops.length > 0}>
          {ops.length ? `Offline · ${toSync} sets to sync` : 'Synced'}
        </span>}
      </header>
      <main>
        {error && <p className="error panel" role="alert">{error}</p>}
        {active === null && <section className="panel">
          <p>No active workout.</p>
          <a className="primary" href="/routines">Choose a quest</a>
        </section>}
        {active && <section className="panel banner">
          <div>
            <p className="label">✧ Training quest</p>
            <h2>Session</h2>
            {active.routine_id && <p>Log a set for each exercise to earn <b>+50 XP</b>.</p>}
          </div>
          <dl className="stats">
            <div><dt>Sets</dt><dd>{sets.length}</dd></div>
            <div><dt>Reps</dt><dd>{reps}</dd></div>
            <div><dt>Kg lifted</dt><dd>{Math.round(kg).toLocaleString()}</dd></div>
          </dl>
          {exercises.length > 0 && <ol className="objectives" data-testid="session-exercises">
            {exercises.map((x) => <li key={x.position} data-done={sets.some((y) => y.position === x.position)}>{x.exercise.name}</li>)}
          </ol>}
        </section>}
        {active && (exercises.length
          ? <div className="cards">
            {exercises.map((x, i) => (
              <Card key={x.position} n={i + 1} ex={x} sets={sets.filter((s) => s.position === x.position)}
                onLog={(w, r) => logSet(x.position, w, r)} onRest={(r) => setRest(x.position, r)} />
            ))}
          </div>
          : <section className="panel"><p>No exercises yet</p></section>)}
      </main>
      {active && <div className="finish-bar">
        <button type="button" className="finish" onClick={() => { setError(null); void finish() }}>Finish workout</button>
      </div>}
    </div>
  )
}

function Card({ n, ex, sets, onLog, onRest }: { n: number; ex: Ex; sets: SetRow[]; onLog: (weight: number | null, reps: number) => void; onRest: (seconds: number) => void }) {
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const [rest, setRestText] = useState(String(ex.rest_seconds))
  const [restEnd, setRestEnd] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const [logged, setLogged] = useState(0) // counts logs so a repeat set restarts the 2 s acknowledgement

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

  useEffect(() => {
    if (!logged) return
    const t = setTimeout(() => setLogged(0), 2000)
    return () => clearTimeout(t)
  }, [logged])

  // Weight and reps stay filled after logging, so a repeat set is one tap.
  function log(e: React.FormEvent) {
    e.preventDefault()
    try { audio ??= new AudioContext() } catch { /* no Web Audio: visual cue only */ }
    onLog(weight === '' ? null : Number(weight), Number(reps))
    setLogged((k) => k + 1)
    const n = Date.now()
    setNow(n)
    setRestEnd(n + ex.rest_seconds * 1000)
  }

  const left = restEnd === null ? 0 : Math.max(0, Math.ceil((restEnd - now) / 1000))
  const done = sets.length > 0
  return (
    <section className="panel card" data-testid="session-exercise" data-done={done}>
      <div className="row">
        <p className="label objective">{`${done ? '✓' : '◇'} Objective ${String(n).padStart(2, '0')}`}</p>
        <a href={`/exercises?id=${encodeURIComponent(ex.exercise.id)}`}>Form guide</a>
      </div>
      <h2>{ex.exercise.name}</h2>
      <ol className="set-list" data-testid="sets">
        {sets.map((s) => <li key={s.id}>{setLine(s)}</li>)}
      </ol>
      {!done && <p className="muted none">No sets logged yet</p>}
      <form onSubmit={log}>
        <div className="entry">
          <label>Weight (kg)<input type="number" inputMode="decimal" min="0" step="any" placeholder="Optional" value={weight} onChange={(e) => { setWeight(e.target.value); setLogged(0) }} /></label>
          <label>Reps<input type="number" inputMode="numeric" min="1" step="1" required value={reps} onChange={(e) => { setReps(e.target.value); setLogged(0) }} /></label>
        </div>
        <div className="log-row">
          <button type="submit" className="primary">Log set</button>
          <p className="set-logged" role="status" aria-live="polite">{logged ? 'Set logged' : ''}</p>
        </div>
      </form>
      <div className="rest">
        <label>Rest (s)<input type="number" inputMode="numeric" min="1" step="1" value={rest} onChange={(e) => { setRestText(e.target.value); setLogged(0) }}
          onBlur={() => { const r = Math.round(Number(rest)); if (r > 0 && r !== ex.rest_seconds) onRest(r); else setRestText(String(ex.rest_seconds)) }} /></label>
        {restEnd !== null && <p className="timer" data-testid="rest-timer" role="timer" data-running={left > 0}>
          {left === 0 ? 'Rest done' : `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
        </p>}
      </div>
      {restEnd !== null && left > 0 && <div className="drain" aria-hidden="true"><i style={{ width: `${(100 * left) / ex.rest_seconds}%` }} /></div>}
    </section>
  )
}
