import { useEffect, useState, type CSSProperties } from 'react'
import { supabase } from '../supabase.ts'
import { FORM_STEPS } from '../form-steps.ts'
import { ORC_MASKS } from '../orc.ts'
import { Sky, Tabs } from '../holo.tsx'

type Muscle = { muscle: string; role: 'direct' | 'indirect' }
type Guide = {
  name: string; movement_pattern: string; length_bias: string | null; region: string | null
  fatigue_cost: number | null; is_timed: boolean; unilateral: boolean; exercise_muscle: Muscle[]
}
type Row = { id: string; name: string; exercise_muscle: Muscle[] }

// Browsing groups, by an exercise's first direct muscle.
const GROUPS: [string, string[]][] = [
  ['Chest', ['chest']], ['Back', ['upper_back', 'lats', 'traps', 'lower_back']], ['Shoulders', ['front_delts', 'side_delts', 'rear_delts']],
  ['Arms', ['biceps', 'triceps', 'forearms']], ['Core', ['abs']], ['Legs', ['glutes', 'quads', 'hamstrings', 'adductors', 'calves', 'tibialis']],
]
const groupOf = (x: Row) => {
  const main = x.exercise_muscle.find((m) => m.role === 'direct')?.muscle
  return GROUPS.find(([, ms]) => main && ms.includes(main))?.[0] ?? 'Other'
}

const label = (m: string) => m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' ')

export function Exercises() {
  const id = new URLSearchParams(window.location.search).get('id')
  return id ? <GuideView id={id} /> : <List />
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="holo train">
      <Sky scene={2} />
      <header className="holo-top"><h1>{title}</h1><span>✧ Grimrank</span></header>
      <main>{children}</main>
      <Tabs current="/routines" />
    </div>
  )
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <ul className="results catalogue">
      {rows.map((x) => (
        <li key={x.id}>
          <a href={`/exercises?id=${encodeURIComponent(x.id)}`} aria-label={x.name}>
            <span>{x.name}</span>
            <small>{x.exercise_muscle.filter((m) => m.role === 'direct').map((m) => label(m.muscle)).join(' · ')}</small>
          </a>
        </li>
      ))}
    </ul>
  )
}

function List() {
  const [all, setAll] = useState<Row[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('exercise').select('id, name, exercise_muscle(muscle, role)').order('name')
      .then(({ data, error: err }) => { setAll((data ?? []) as Row[]); setError(err?.message ?? null) })
  }, [])

  const q = query.trim().toLowerCase()
  const shown = q ? all.filter((x) => x.name.toLowerCase().includes(q)) : all
  const groups = [...GROUPS.map(([g]) => g), 'Other'].map((g) => [g, all.filter((x) => groupOf(x) === g)] as const).filter(([, xs]) => xs.length)
  return (
    <Shell title="EXERCISES">
      {error && <p className="error panel" role="alert">{error}</p>}
      <section className="panel">
        <p className="label">✧ Training</p>
        <h2>Exercise library</h2>
        <label className="search">Search exercises<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        {q ? (shown.length ? <Rows rows={shown} /> : <p className="muted">{`No exercise matches “${query.trim()}”.`}</p>)
          : groups.map(([g, xs]) => (
            <details key={g} className="group">
              <summary>{g}<small>{xs.length}</small></summary>
              <Rows rows={xs} />
            </details>
          ))}
      </section>
    </Shell>
  )
}

function GuideView({ id }: { id: string }) {
  const [guide, setGuide] = useState<Guide | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('exercise').select('name, movement_pattern, length_bias, region, fatigue_cost, is_timed, unilateral, exercise_muscle(muscle, role)').eq('id', id).maybeSingle()
      .then(({ data, error: err }) => { setGuide(data as Guide | null); setError(err?.message ?? null) })
  }, [id])

  const steps = guide ? FORM_STEPS[guide.movement_pattern] ?? [] : []
  const facts = guide ? [
    guide.region && label(guide.region),
    guide.length_bias === 'lengthened' && 'Lengthened bias',
    guide.length_bias === 'shortened' && 'Shortened bias',
    guide.unilateral && 'One side at a time',
    guide.is_timed && 'Timed hold',
  ].filter(Boolean) as string[] : []
  return (
    <Shell title="FORM GUIDE">
      {error && <p className="error panel" role="alert">{error}</p>}
      {guide === undefined && !error && <p className="panel muted">Loading guide…</p>}
      {guide === null && <section className="panel"><h2>Exercise not found</h2><a className="primary" href="/exercises">All exercises</a></section>}
      {guide && <section className="panel guide">
        <p className="label">✧ Training</p>
        <h2>{guide.name}</h2>
        <p className="muted">{label(guide.movement_pattern)}</p>
        <div className="orcs" role="img" aria-label="Orc front and back with the worked muscles glowing">
          {(['front', 'back'] as const).map((view) => (
            <div key={view} className="orc" data-testid={`orc-${view}`} style={{ '--outline': `url(/orc/${view}_base.webp)` } as CSSProperties}>
              <img src={`/orc/${view}_base.webp`} alt="" />
              {guide.exercise_muscle.filter((m) => (ORC_MASKS[view] as readonly string[]).includes(m.muscle)).map((m) => (
                <img key={m.muscle} className={`glow ${m.role}`} src={`/orc/${view}_${m.muscle}.webp`} alt="" data-muscle={m.muscle} data-role={m.role} />
              ))}
              <img src={`/orc/${view}_lines.webp`} alt="" />
            </div>
          ))}
        </div>
        <h3>Muscles</h3>
        <ul className="chips" data-testid="guide-muscles">
          {guide.exercise_muscle.map((m) => <li key={m.muscle} data-role={m.role}>{`${label(m.muscle)} · ${m.role}`}</li>)}
        </ul>
        {(facts.length > 0 || guide.fatigue_cost) && <div className="facts">
          {guide.fatigue_cost && <span className="pips" aria-label={`Fatigue cost ${guide.fatigue_cost} of 5`}>
            Fatigue {[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i <= guide.fatigue_cost!} />)}
          </span>}
          {facts.map((f) => <span key={f} className="tag">{f}</span>)}
        </div>}
        <h3>How to</h3>
        <ol className="steps" data-testid="form-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <a className="primary" href="/exercises">All exercises</a>
      </section>}
    </Shell>
  )
}
