import { useEffect, useState, type CSSProperties } from 'react'
import { supabase } from '../supabase.ts'
import { muscleLabel, type Muscle } from '../progress.ts'
import { ORC_MASKS } from '../orc.ts'
import { tierColor } from '../tiers.ts'

// Result of the public.dashboard SQL function.
type Dash = {
  muscles: { muscle: Muscle; tier: string | null; sets: number; week_sets: number }[]
  weekly: { week_start: string; volume: number; sets: number }[]
  lifts: { exercise_id: string; name: string; points: { day: string; best_kg: number }[] }[]
}

const W = 320, H = 140, PAD = 20

function Figure({ muscles }: { muscles: Dash['muscles'] }) {
  return (
    <div className="orcs ranked" data-testid="ranked-figure">
      {(['front', 'back'] as const).map((view) => (
        <div key={view} className="orc" data-view={view}>
          <img src={`/orc/${view}_base.webp`} alt="" />
          {muscles.filter((m) => m.tier && (ORC_MASKS[view] as readonly string[]).includes(m.muscle)).map((m) => {
            const color = tierColor(m.tier)!
            const url = `url(/orc/${view}_${m.muscle}.webp)`
            const style = { backgroundColor: color, maskImage: url, WebkitMaskImage: url, filter: `drop-shadow(0 0 6px ${color})` } as CSSProperties
            return <div key={m.muscle} className="tier-layer" style={style} data-muscle={m.muscle} data-tier={m.tier!} data-color={color} />
          })}
          <img src={`/orc/${view}_lines.webp`} alt="" />
        </div>
      ))}
    </div>
  )
}

function VolumeChart({ weekly }: { weekly: Dash['weekly'] }) {
  const max = Math.max(1, ...weekly.map((w) => w.volume))
  const bw = (W - PAD) / weekly.length
  return (
    <svg className="chart" data-testid="volume-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weekly volume">
      {weekly.map((w, i) => {
        const h = (w.volume / max) * (H - PAD)
        return (
          <rect key={w.week_start} x={PAD + i * bw + 2} y={H - PAD - h} width={bw - 4} height={h}
            data-week={w.week_start} data-volume={w.volume} data-sets={w.sets}>
            <title>{`${w.week_start}: ${w.volume} kg · ${w.sets} sets`}</title>
          </rect>
        )
      })}
      <line x1={PAD} y1={H - PAD} x2={W} y2={H - PAD} />
    </svg>
  )
}

function LiftChart({ lifts }: { lifts: Dash['lifts'] }) {
  const [picked, setPicked] = useState(lifts[0]?.exercise_id ?? '')
  const lift = lifts.find((l) => l.exercise_id === picked) ?? lifts[0]
  if (!lift) return <p>Log a weighted set to see progress.</p>
  const kgs = lift.points.map((p) => p.best_kg)
  const lo = Math.min(...kgs), span = Math.max(...kgs) - lo || 1
  const n = lift.points.length
  const xy = lift.points.map((p, i) => [PAD + (n === 1 ? (W - PAD) / 2 : (i / (n - 1)) * (W - 2 * PAD)), PAD + (1 - (p.best_kg - lo) / span) * (H - 2 * PAD)])
  return <>
    <label>Lift
      <select value={lift.exercise_id} onChange={(e) => setPicked(e.target.value)}>
        {lifts.map((l) => <option key={l.exercise_id} value={l.exercise_id}>{l.name}</option>)}
      </select>
    </label>
    <svg className="chart" data-testid="lift-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${lift.name} best weight per day`}>
      <polyline points={xy.map((p) => p.join(',')).join(' ')} />
      {lift.points.map((p, i) => (
        <circle key={p.day} cx={xy[i][0]} cy={xy[i][1]} r={4} data-day={p.day} data-kg={p.best_kg}>
          <title>{`${p.day}: ${p.best_kg} kg`}</title>
        </circle>
      ))}
    </svg>
  </>
}

export function Dashboard() {
  const [dash, setDash] = useState<Dash | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    supabase.rpc('dashboard', { tz }).then(({ data, error: err }) => {
      if (stale) return
      setDash(data as Dash | null); setError(err?.message ?? null)
    })
    return () => { stale = true }
  }, [])

  return (
    <main className="frame dashboard" data-testid="dashboard">
      <h1>DASHBOARD</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {dash && <div className="dash-grid">
        <Figure muscles={dash.muscles} />
        <div>
          <section className="card">
            <h2>Body parts</h2>
            <ul className="stats">
              {dash.muscles.map((m) => <li key={m.muscle} data-testid="body-stat">{`${muscleLabel(m.muscle)} ${m.tier ?? '—'} ${m.sets} sets · ${m.week_sets} this week`}</li>)}
            </ul>
          </section>
          <section className="card">
            <h2>Weekly volume</h2>
            <VolumeChart weekly={dash.weekly} />
          </section>
          <section className="card">
            <h2>Progress</h2>
            <LiftChart lifts={dash.lifts} />
          </section>
        </div>
      </div>}
      <p><a href="/status">Status</a></p>
    </main>
  )
}
