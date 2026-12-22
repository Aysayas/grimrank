import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { navigate } from '../router.ts'
import { Sky, Tabs } from '../holo.tsx'

type Exercise = { id: string; name: string }
type Routine = { id: string; name: string; routine_exercise: { position: number; exercise: { id: string; name: string } }[] }

export function Routines() {
  const [routines, setRoutines] = useState<Routine[]>([])
  const [hasSession, setHasSession] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Exercise[]>([])
  const [draft, setDraft] = useState<Exercise[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const [r, s] = await Promise.all([
      supabase.from('routine').select('id, name, routine_exercise(position, exercise(id, name))')
        .order('created_at').order('position', { referencedTable: 'routine_exercise' }),
      supabase.from('workout_session').select('id').limit(1),
    ])
    setError(r.error?.message ?? s.error?.message ?? null)
    setRoutines((r.data ?? []) as unknown as Routine[])
    setHasSession((s.data ?? []).length > 0)
  }
  useEffect(() => { load() }, [])

  useEffect(() => {
    const q = query.trim()
    if (!q) { setResults([]); return }
    let stale = false
    supabase.from('exercise').select('id, name').ilike('name', `%${q}%`).order('name').limit(20)
      .then(({ data }) => { if (!stale) setResults(data ?? []) })
    return () => { stale = true }
  }, [query])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { data, error: err } = await supabase.from('routine').insert({ name: name.trim() }).select('id').single()
    const err2 = data && draft.length
      ? (await supabase.from('routine_exercise').insert(draft.map((x, position) => ({ routine_id: data.id, exercise_id: x.id, position })))).error
      : null
    setBusy(false)
    if (err ?? err2) { setError((err ?? err2)!.message); return }
    setCreating(false); setName(''); setQuery(''); setDraft([])
    await load()
  }

  async function start(args: { from_routine?: string; repeat_last?: boolean }) {
    setBusy(true)
    const { error: err } = await supabase.rpc('start_workout', args)
    setBusy(false)
    if (err) setError(err.message)
    else navigate('/workout')
  }

  return (
    <div className="holo train">
      <Sky scene={2} />
      <header className="holo-top"><h1>ROUTINES</h1><span>✧ Grimrank</span></header>
      <main>
        {error && <p className="error panel" role="alert">{error}</p>}
        <section className="panel">
          <p className="label">✧ Training</p>
          <h2>Start training</h2>
          <div className="links">
            <button type="button" disabled={busy} onClick={() => start({})}>Start empty workout</button>
            <button type="button" disabled={busy || !hasSession} onClick={() => start({ repeat_last: true })}>Repeat last workout</button>
          </div>
        </section>
        {routines.map((r) => (
          <section key={r.id} className="panel routine" data-testid="routine">
            <p className="label">Quest</p>
            <h2>{r.name}</h2>
            <p className="muted">{`${r.routine_exercise.length} exercise${r.routine_exercise.length === 1 ? '' : 's'}`}</p>
            <ol className="moves">
              {r.routine_exercise.map((x) => (
                <li key={x.position}><a href={`/exercises?id=${encodeURIComponent(x.exercise.id)}`} aria-label={`${x.exercise.name} form guide`}>{x.exercise.name}</a></li>
              ))}
            </ol>
            <button type="button" className="primary" disabled={busy} onClick={() => start({ from_routine: r.id })}>Start</button>
          </section>
        ))}
        {creating ? (
          <form onSubmit={save} className="panel builder">
            <h2>New routine</h2>
            <label>Routine name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
            <ol className="moves" data-testid="new-routine-exercises">
              {draft.map((x, i) => (
                <li key={i}>{x.name}<button type="button" className="remove" aria-label={`Remove ${x.name}`}
                  onClick={() => setDraft(draft.filter((_, j) => j !== i))} /></li>
              ))}
            </ol>
            <label>Search exercises<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            <ul className="results">
              {results.map((x) => (
                <li key={x.id}><button type="button" aria-label={`Add ${x.name}`} onClick={() => setDraft([...draft, x])}>+ {x.name}</button></li>
              ))}
            </ul>
            <button type="submit" className="primary" disabled={busy || !name.trim()}>Save routine</button>
          </form>
        ) : (
          <button type="button" className="primary new" onClick={() => setCreating(true)}>New routine</button>
        )}
      </main>
      <Tabs current="/routines" />
    </div>
  )
}
