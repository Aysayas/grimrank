import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'

type Active = { session_exercise: { position: number; exercise: { name: string } }[] }

export function Workout() {
  const [active, setActive] = useState<Active | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('workout_session').select('id, session_exercise(position, exercise(name))')
      .is('ended_at', null).order('started_at', { ascending: false }).order('position', { referencedTable: 'session_exercise' })
      .limit(1).maybeSingle()
      .then(({ data, error: err }) => { setError(err?.message ?? null); setActive(data as unknown as Active | null) })
  }, [])

  const exercises = active?.session_exercise ?? []
  return (
    <main className="frame">
      <h1>WORKOUT</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {active === null && <p>No active workout.</p>}
      {active && (exercises.length
        ? <ol data-testid="session-exercises">{exercises.map((x) => <li key={x.position}>{x.exercise.name}</li>)}</ol>
        : <p>No exercises yet</p>)}
      <p><a href="/routines">Routines</a></p>
    </main>
  )
}
