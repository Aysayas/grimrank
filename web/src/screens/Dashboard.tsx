import { useEffect, useState, type CSSProperties } from 'react'
import { supabase } from '../supabase.ts'
import { muscleLabel, type Muscle } from '../progress.ts'
import { ORC_MASKS } from '../orc.ts'
import { LADDER, tierColor, tierStart } from '../tiers.ts'
import { Meter, Sky, Tabs } from '../holo.tsx'

// Result of the public.dashboard SQL function.
type Dash = {
  muscles: { muscle: Muscle; tier: string | null; sets: number; week_sets: number }[]
  weekly: { week_start: string; volume: number; sets: number }[]
  lifts: { exercise_id: string; name: string; points: { day: string; best_kg: number }[] }[]
}

const W = 320, H = 160, PAD = 20

function Figure({ muscles }: { muscles: Dash['muscles'] }) {
  return (
    <div className="orcs ranked" data-testid="ranked-figure" role="img" aria-label="Orc front and back, muscles coloured by rank">
      {(['front', 'back'] as const).map((view) => (
        <div key={view} className="orc" data-view={view} style={{ '--outline': `url(/orc/${view}_base.webp)` } as CSSProperties}>
          <img src={`/orc/${view}_base.webp`} alt="" />
          {muscles.filter((m) => m.tier && (ORC_MASKS[view] as readonly string[]).includes(m.muscle)).map((m) => {
            const color = tierColor(m.tier)!
            const url = `url(/orc/${view}_${m.muscle}.webp)`
            const style = { backgroundColor: color, maskImage: url, WebkitMaskImage: url, filter: `drop-shadow(0 0 6px ${color})` } as CSSProperties
            return <i key={m.muscle} className="tier-layer" style={style} data-muscle={m.muscle} data-tier={m.tier!} data-color={color} />
          })}
          <img src={`/orc/${view}_lines.webp`} alt="" />
        </div>
      ))}
    </div>
  )
}

const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

function VolumeChart({ weekly }: { weekly: Dash['weekly'] }) {
  const max = Math.max(1, ...weekly.map((w) => w.volume))
  const bw = (W - PAD) / weekly.length
  const top = PAD + 4, base = H - PAD
  return (
    <svg className="chart" data-testid="volume-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weekly volume in kg, last 8 weeks">
      <defs><linearGradient id="vol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#96eeff" /><stop offset="1" stopColor="#348bb3" /></linearGradient></defs>
      {weekly.map((w, i) => {
        const h = (w.volume / max) * (base - top)
        const x = PAD + i * bw + 2
        return (
          <g key={w.week_start}>
            <rect x={x} y={base - h} width={bw - 4} height={h} data-week={w.week_start} data-volume={w.volume} data-sets={w.sets}>
              <title>{`${w.week_start}: ${w.volume} kg · ${w.sets} sets`}</title>
            </rect>
            {w.volume > 0 && <text x={x + (bw - 4) / 2} y={base - h - 4} className="value">{Math.round(w.volume)}</text>}
            {(i % 2 === 1 || i === weekly.length - 1) && <text x={x + (bw - 4) / 2} y={H - 6} className="axis">{day(w.week_start)}</text>}
          </g>
        )
      })}
      <line x1={PAD} y1={base} x2={W} y2={base} />
      {max === 1 && <text x={W / 2} y={H / 2} className="empty">No volume yet</text>}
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
    <p className="chart-note">{`${kgs[0]}${n > 1 ? ` → ${kgs[n - 1]}` : ''} kg · ${day(lift.points[0].day)}${n > 1 ? ` – ${day(lift.points[n - 1].day)}` : ''}`}</p>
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

  const ranks = dash?.muscles.map((m) => ({ ...m, credited: m.sets })) ?? []
  return (
    <div className="holo dashboard">
      <Sky />
      <header className="holo-top">
        <h1>DASHBOARD</h1>
        <span>✧ Grimrank</span>
      </header>
      <main data-testid="dashboard" aria-busy={!dash && !error}>
        {error && <p className="error panel" role="alert">{error}</p>}
        {!dash && !error && <p className="panel muted">Reading your ranks…</p>}
        {dash && <div className="dash-grid">
          <section className="panel">
            <h2>Muscle ranks</h2>
            <Figure muscles={dash.muscles} />
            {ranks.map((m) => <Meter key={m.muscle} rank={m} testid="body-stat">{`${m.sets} sets · ${m.week_sets} this week`}</Meter>)}
            <details className="all">
              <summary>Rank ladder</summary>
              <ol className="ladder">
                {LADDER.map((t, k) => {
                  const here = ranks.filter((m) => m.tier === t).map((m) => muscleLabel(m.muscle))
                  return (
                    <li key={t} style={{ '--tone': tierColor(t) } as CSSProperties} data-here={here.length > 0}>
                      <strong>{t}</strong>
                      <span>{`${tierStart(k)} sets`}</span>
                      {here.length > 0 && <small>{here.join(', ')}</small>}
                    </li>
                  )
                })}
              </ol>
            </details>
          </section>
          <div>
            <section className="panel">
              <h2>Weekly volume</h2>
              <VolumeChart weekly={dash.weekly} />
            </section>
            <section className="panel">
              <h2>Progress</h2>
              <LiftChart lifts={dash.lifts} />
            </section>
          </div>
        </div>}
      </main>
      <Tabs current="/dashboard" />
    </div>
  )
}
