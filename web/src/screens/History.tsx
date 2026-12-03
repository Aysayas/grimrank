import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { durationMinutes, prs, setLine, volume, type SummarySet } from '../summary.ts'
import { muscleLabel, reward, type Muscle, type MuscleMap, type ProgressSession, type Reward } from '../progress.ts'

type SetRow = { set_number: number; weight_kg: number | null; reps: number }
type Ex = { position: number; exercise: { id: string; name: string }; session_set: SetRow[] }
type Sess = { id: string; started_at: string; ended_at: string | null; routine: { name: string } | null; session_exercise: Ex[] }
type Earlier = { session_exercise: { exercise_id: string; session_set: SetRow[] }[] }

const title = (s: Sess) => s.routine?.name ?? 'Empty workout'
const day = (s: Sess) => new Date(s.started_at).toLocaleDateString()
const allSets = (s: Sess) => s.session_exercise.flatMap((x) => x.session_set)
const minutes = (s: Sess) => durationMinutes(s.started_at, s.ended_at ?? new Date().toISOString())

type ProgressRow = {
  id: string; started_at: string; ended_at: string
  routine: { routine_exercise: { exercise_id: string }[] } | null
  session_exercise: { exercise_id: string; exercise: { exercise_muscle: { muscle: Muscle; role: 'direct' | 'indirect' }[] }; session_set: { id: string }[] }[]
}

// The signed-in user's finished sessions (RLS) and the muscles of every exercise in them, for progress.ts.
export async function loadProgress(): Promise<{ sessions: ProgressSession[]; muscles: MuscleMap; error: string | null }> {
  const { data, error } = await supabase.from('workout_session')
    .select('id, started_at, ended_at, routine(routine_exercise(exercise_id)), session_exercise(exercise_id, exercise(exercise_muscle(muscle, role)), session_set(id))')
    .not('ended_at', 'is', null)
  const muscles: MuscleMap = {}
  const sessions = ((data ?? []) as unknown as ProgressRow[]).map((r) => {
    for (const x of r.session_exercise) muscles[x.exercise_id] = x.exercise.exercise_muscle
    return {
      id: r.id, started_at: r.started_at, ended_at: r.ended_at,
      routine: r.routine ? r.routine.routine_exercise.map((x) => x.exercise_id) : null,
      sets: r.session_exercise.flatMap((x) => x.session_set.map(() => x.exercise_id)),
    }
  })
  return { sessions, muscles, error: error?.message ?? null }
}

export function History() {
  const id = new URLSearchParams(window.location.search).get('id')
  return id ? <Summary id={id} /> : <List />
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

  return (
    <main className="frame">
      <h1>HISTORY</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && !sessions.length && <p>No finished workouts yet.</p>}
      <ul className="results">
        {sessions.map((s) => (
          <li key={s.id} data-testid="history-session">
            <a href={`/history?id=${encodeURIComponent(s.id)}`}>{`${title(s)} · ${day(s)}`}</a>
            {` · ${minutes(s)} min · ${volume(allSets(s))} kg`}
          </li>
        ))}
      </ul>
      <p><a href="/status">Status</a></p>
    </main>
  )
}

function Summary({ id }: { id: string }) {
  const [session, setSession] = useState<Sess | null | undefined>(undefined)
  const [records, setRecords] = useState<{ exercise: string; weight_kg: number }[]>([])
  const [rew, setRew] = useState<Reward | null>(null)
  const [error, setError] = useState<string | null>(null)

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
      const p = await loadProgress()
      if (stale) return
      if (p.error) { setError(p.error); return }
      if (p.sessions.some((x) => x.id === s.id)) setRew(reward(p.sessions, s.id, p.muscles))
    })()
    return () => { stale = true }
  }, [id])

  return (
    <main className="frame">
      {error && <p className="error" role="alert">{error}</p>}
      {session === null && <h1>Workout not found</h1>}
      {session && <>
        <h1>{`${title(session)} · ${day(session)}`}</h1>
        <p className="draft">{`Duration ${minutes(session)} min`}</p>
        <p className="draft">{`Volume ${volume(allSets(session))} kg`}</p>
        {rew && <section className="card" data-testid="reward">
          <h2>Reward</h2>
          <p>{`+${rew.xp} XP`}</p>
          {rew.quest && <p>Quest complete +50 XP</p>}
          {rew.levelUp && <p>{`Level up · Level ${rew.level}`}</p>}
          {rew.rankUps.length
            ? <ul>{rew.rankUps.map((r) => <li key={r.muscle}>{`Rank up · ${muscleLabel(r.muscle)} ${r.tier}`}</li>)}</ul>
            : <p>No rank-ups this time</p>}
        </section>}
        <section className="card" data-testid="prs">
          <h2>PRs</h2>
          {records.length
            ? <ul>{records.map((p) => <li key={p.exercise}>{`${p.exercise} · ${p.weight_kg} kg`}</li>)}</ul>
            : <p>No PRs this time</p>}
        </section>
        {session.session_exercise.map((x) => (
          <section key={x.position} className="card" data-testid="summary-exercise">
            <h2>{x.exercise.name}</h2>
            <ol>{x.session_set.map((s) => <li key={s.set_number}>{setLine(s)}</li>)}</ol>
            <p>{`${volume(x.session_set)} kg`}</p>
          </section>
        ))}
      </>}
      <p><a href="/history">All workouts</a></p>
    </main>
  )
}
