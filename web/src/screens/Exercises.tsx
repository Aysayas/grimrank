import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { FORM_STEPS } from '../form-steps.ts'

type Muscle = { muscle: string; role: 'direct' | 'indirect' }
type Guide = { name: string; movement_pattern: string; exercise_muscle: Muscle[] }

// Which per-view masks exist in web/public/orc (copied from Ascend).
const MASKS = {
  front: ['abs', 'adductors', 'biceps', 'calves', 'chest', 'forearms', 'front_delts', 'glutes', 'quads', 'side_delts', 'tibialis', 'traps'],
  back: ['abs', 'adductors', 'calves', 'forearms', 'glutes', 'hamstrings', 'lats', 'lower_back', 'rear_delts', 'side_delts', 'tibialis', 'traps', 'triceps', 'upper_back'],
} as const
const label = (m: string) => m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' ')

export function Exercises() {
  const id = new URLSearchParams(window.location.search).get('id')
  return id ? <GuideView id={id} /> : <List />
}

function List() {
  const [all, setAll] = useState<{ id: string; name: string }[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('exercise').select('id, name').order('name')
      .then(({ data, error: err }) => { setAll(data ?? []); setError(err?.message ?? null) })
  }, [])

  const q = query.trim().toLowerCase()
  const shown = q ? all.filter((x) => x.name.toLowerCase().includes(q)) : all
  return (
    <main className="frame">
      <h1>EXERCISES</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <label>Search exercises<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <ul className="results">
        {shown.map((x) => <li key={x.id}><a href={`/exercises?id=${encodeURIComponent(x.id)}`}>{x.name}</a></li>)}
      </ul>
      <p><a href="/status">Status</a></p>
    </main>
  )
}

function GuideView({ id }: { id: string }) {
  const [guide, setGuide] = useState<Guide | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('exercise').select('name, movement_pattern, exercise_muscle(muscle, role)').eq('id', id).maybeSingle()
      .then(({ data, error: err }) => { setGuide(data as Guide | null); setError(err?.message ?? null) })
  }, [id])

  const steps = guide ? FORM_STEPS[guide.movement_pattern] ?? [] : []
  return (
    <main className="frame">
      {error && <p className="error" role="alert">{error}</p>}
      {guide === null && <h1>Exercise not found</h1>}
      {guide && <>
        <h1>{guide.name}</h1>
        <div className="orcs">
          {(['front', 'back'] as const).map((view) => (
            <div key={view} className="orc" data-testid={`orc-${view}`}>
              <img src={`/orc/${view}_base.webp`} alt="" />
              {guide.exercise_muscle.filter((m) => (MASKS[view] as readonly string[]).includes(m.muscle)).map((m) => (
                <img key={m.muscle} className={`glow ${m.role}`} src={`/orc/${view}_${m.muscle}.webp`} alt="" data-muscle={m.muscle} data-role={m.role} />
              ))}
              <img src={`/orc/${view}_lines.webp`} alt="" />
            </div>
          ))}
        </div>
        <h2>Muscles</h2>
        <ul data-testid="guide-muscles">
          {guide.exercise_muscle.map((m) => <li key={m.muscle}>{`${label(m.muscle)} · ${m.role}`}</li>)}
        </ul>
        <h2>How to</h2>
        <ol data-testid="form-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </>}
      <p><a href="/exercises">All exercises</a></p>
    </main>
  )
}
