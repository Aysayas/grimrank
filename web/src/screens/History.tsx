import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { durationMinutes, prs, setLine, volume, type SummarySet } from '../summary.ts'
import { muscleLabel, type Reward } from '../progress.ts'
import { cardLines, drawCard } from '../share-card.ts'
import { tierColor } from '../tiers.ts'
import { Sky, Tabs } from '../holo.tsx'

type SetRow = { set_number: number; weight_kg: number | null; reps: number }
type Ex = { position: number; exercise: { id: string; name: string }; session_set: SetRow[] }
type Sess = { id: string; started_at: string; ended_at: string | null; routine: { name: string } | null; session_exercise: Ex[] }
type Earlier = { session_exercise: { exercise_id: string; session_set: SetRow[] }[] }

const title = (s: Sess) => s.routine?.name ?? 'Empty workout'
const day = (s: Sess) => new Date(s.started_at).toLocaleDateString()
const allSets = (s: Sess) => s.session_exercise.flatMap((x) => x.session_set)
const month = (s: Sess) => new Date(s.started_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="holo train history">
      <Sky scene={2} />
      <header className="holo-top"><h1>{title}</h1><span>✧ Grimrank</span></header>
      <main>{children}</main>
      <Tabs current="/routines" />
    </div>
  )
}
const minutes = (s: Sess) => durationMinutes(s.started_at, s.ended_at ?? new Date().toISOString())

export function History() {
  const id = new URLSearchParams(window.location.search).get('id')
  return id ? <Summary key={id} id={id} /> : <List />
}

function List() {
  const [sessions, setSessions] = useState<Sess[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('workout_session')
      .select('id, started_at, ended_at, routine(name), session_exercise(position, exercise(id, name), session_set(set_number, weight_kg, reps))')
      .not('ended_at', 'is', null).order('started_at', { ascending: false })
      .then(({ data, error: err }) => { setSessions((data ?? []) as unknown as Sess[]); setError(err?.message ?? null) })
  }, [])

  const months = [...new Set(sessions.map(month))]
  return (
    <Shell title="HISTORY">
      {error && <p className="error panel" role="alert">{error}</p>}
      <section className="panel">
        <p className="label">✧ Training</p>
        <h2>Workout history</h2>
        {!error && !sessions.length && <>
          <p>No finished workouts yet.</p>
          <a className="primary" href="/routines">Choose a quest</a>
        </>}
        {months.map((m) => (
          <div key={m} className="month">
            <h3>{m}</h3>
            <ul className="results catalogue">
              {sessions.filter((s) => month(s) === m).map((s) => (
                <li key={s.id} data-testid="history-session">
                  <a href={`/history?id=${encodeURIComponent(s.id)}`}>
                    <span>{`${title(s)} · ${day(s)}`}</span>
                    <small>{`${minutes(s)} min · ${volume(allSets(s))} kg · ${allSets(s).length} sets`}</small>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </Shell>
  )
}

function Summary({ id }: { id: string }) {
  const [session, setSession] = useState<Sess | null | undefined>(undefined)
  const [records, setRecords] = useState<{ exercise: string; weight_kg: number }[]>([])
  const [rew, setRew] = useState<Reward | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Set once by a fresh finish; read without removing so StrictMode remounts keep it.
  const [fresh] = useState(() => { try { return sessionStorage.getItem('grimrank:celebrate') === id } catch { return false } })
  useEffect(() => { try { if (sessionStorage.getItem('grimrank:celebrate') === id) sessionStorage.removeItem('grimrank:celebrate') } catch { /* ignore */ } }, [id])
  const pulse = fresh && rew ? (rew.rank_ups.length ? 'rank' : records.length ? 'pr' : 'done') : null

  useEffect(() => {
    let stale = false
    ;(async () => {
      const { data, error: err } = await supabase.from('workout_session')
        .select('id, started_at, ended_at, routine(name), session_exercise(position, exercise(id, name), session_set(set_number, weight_kg, reps))')
        .eq('id', id).order('position', { referencedTable: 'session_exercise' })
        .order('set_number', { referencedTable: 'session_exercise.session_set' }).maybeSingle()
      if (stale) return
      if (err) { setError(err.message); return }
      const s = data as unknown as Sess | null
      setSession(s)
      if (!s) return
      // RLS limits this to the signed-in user's own sessions.
      const { data: before, error: err2 } = await supabase.from('workout_session')
        .select('session_exercise(exercise_id, session_set(weight_kg, reps))')
        .not('ended_at', 'is', null).lt('started_at', s.started_at)
      if (stale) return
      if (err2) { setError(err2.message); return }
      const tag = (exercise: string) => (x: SetRow): SummarySet => ({ exercise, weight_kg: x.weight_kg, reps: x.reps })
      const earlier = (before as unknown as Earlier[]).flatMap((e) => e.session_exercise.flatMap((x) => x.session_set.map(tag(x.exercise_id))))
      const current = s.session_exercise.flatMap((x) => x.session_set.map(tag(x.exercise.id)))
      const names = new Map(s.session_exercise.map((x) => [x.exercise.id, x.exercise.name]))
      setRecords(prs(current, earlier).map((p) => ({ ...p, exercise: names.get(p.exercise)! })))
      if (!s.ended_at) return
      const { data: r, error: err3 } = await supabase.rpc('session_reward', { p_session: s.id })
      if (stale) return
      if (err3) { setError(err3.message); return }
      setRew(r as Reward | null)
    })()
    return () => { stale = true }
  }, [id])

  return (
    <Shell title="SUMMARY">
      {error && <p className="error panel" role="alert">{error}</p>}
      {session === undefined && !error && <p className="panel muted">Loading workout…</p>}
      {session === null && <section className="panel"><h2>Workout not found</h2></section>}
      {session && <>
        {rew && <section className="panel reward" data-testid="reward">
          <p className="label">✧ System notification ✧</p>
          <h2>Reward</h2>
          <p className="xp-gain" data-pulse={pulse === 'done'}>{`+${rew.xp} XP`}</p>
          <ul className="reward-rows">
            {rew.quest && <li>Quest complete +50 XP<img className="mark" src="/guardian/quest.webp" alt="" width="32" height="32" loading="lazy" /></li>}
            {rew.level_up && <li>{`Level up · Level ${rew.level}`}</li>}
            {rew.rank_ups.map((r, i) => (
              <li key={r.muscle} data-pulse={pulse === 'rank' && i === 0}>Rank up · {muscleLabel(r.muscle)} <em style={{ color: tierColor(r.tier) ?? undefined }}>{r.tier}</em></li>
            ))}
          </ul>
          {!rew.rank_ups.length && <p className="muted">No rank-ups this time</p>}
        </section>}
        <section className="panel">
          <p className="label">✧ Training</p>
          <h2>{`${title(session)} · ${day(session)}`}</h2>
          <dl className="stats tiles">
            <div><dt>Duration</dt> <dd>{`${minutes(session)} min`}</dd></div>
            <div><dt>Volume</dt> <dd>{`${volume(allSets(session))} kg`}</dd></div>
            <div><dt>Sets</dt> <dd>{allSets(session).length}</dd></div>
          </dl>
        </section>
        <section className="panel" data-testid="prs">
          <h2>New bests</h2>
          {records.length
            ? <ul className="best">{records.map((p, i) => <li key={p.exercise} data-pulse={pulse === 'pr' && i === 0}>{`${p.exercise} · ${p.weight_kg} kg`}<img className="mark" src="/guardian/record.webp" alt="" width="28" height="28" loading="lazy" /></li>)}</ul>
            : <p className="muted">No PRs this time</p>}
        </section>
        <div className="cards">
          {session.session_exercise.map((x) => (
            <section key={x.position} className="panel card" data-testid="summary-exercise">
              <h2>{x.exercise.name}</h2>
              <ol className="set-list">{x.session_set.map((s) => <li key={s.set_number}>{setLine(s)}</li>)}</ol>
              <p className="muted">{`${volume(x.session_set)} kg`}</p>
            </section>
          ))}
        </div>
        {session.ended_at && <ShareCard lines={cardLines({
          title: title(session), date: day(session), minutes: minutes(session), volume: volume(allSets(session)),
          sets: allSets(session).length, prs: records, reward: rew,
        })} fileName={`grimrank-workout-${new Date(session.started_at).toLocaleDateString('en-CA')}.png`} />}
      </>}
      <a className="primary all-link" href="/history">All workouts</a>
    </Shell>
  )
}

// Drawn on the device from the summary on screen; nothing is uploaded.
function ShareCard({ lines, fileName }: { lines: string[]; fileName: string }) {
  const [card, setCard] = useState<{ url: string; file: File } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => () => { if (card) URL.revokeObjectURL(card.url) }, [card])

  const make = async () => {
    setBusy(true); setError(null)
    try {
      const blob = await drawCard(lines)
      setCard({ url: URL.createObjectURL(blob), file: new File([blob], fileName, { type: 'image/png' }) })
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const canShare = !!card && typeof navigator.canShare === 'function' && navigator.canShare({ files: [card.file] })
  const share = () => card && navigator.share({ files: [card.file], title: 'Grimrank workout' }).catch(() => {})

  return (
    <section className="panel share-card">
      <h2>Share card</h2>
      <p className="muted">Drawn on this device. Nothing is uploaded.</p>
      {!card && <button type="button" className="primary" onClick={make} disabled={busy}>Make share card</button>}
      {error && <p className="error" role="alert">{error}</p>}
      {card && <>
        <img src={card.url} alt="Workout share card" data-testid="share-card" />
        <div className="links">
          <a href={card.url} download={fileName}>Download card</a>
          {canShare && <button type="button" onClick={share}>Share</button>}
        </div>
      </>}
    </section>
  )
}
