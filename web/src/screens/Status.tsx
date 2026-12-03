import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { navigate } from '../router.ts'
import { credits, dayStreak, level, MUSCLES, muscleLabel, tier, totalXp, type MuscleMap, type ProgressSession } from '../progress.ts'
import { loadProgress } from './History.tsx'

const QUEST_KEY = 'grimrank:quest'

export function Status() {
  const [sessions, setSessions] = useState<ProgressSession[]>([])
  const [muscles, setMuscles] = useState<MuscleMap>({})
  const [routines, setRoutines] = useState<{ id: string; name: string }[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    Promise.all([loadProgress(), supabase.from('routine').select('id, name').order('created_at')]).then(([p, r]) => {
      if (stale) return
      setError(p.error ?? r.error?.message ?? null)
      setSessions(p.sessions); setMuscles(p.muscles)
      const list = r.data ?? []
      setRoutines(list)
      const saved = localStorage.getItem(QUEST_KEY)
      setPicked(list.some((x) => x.id === saved) ? saved : list[0]?.id ?? null)
    })
    return () => { stale = true }
  }, [])

  function pick(id: string) {
    setPicked(id)
    localStorage.setItem(QUEST_KEY, id)
  }

  async function startQuest() {
    setBusy(true)
    const { error: err } = await supabase.rpc('start_workout', { from_routine: picked })
    setBusy(false)
    if (err) setError(err.message)
    else navigate('/workout')
  }

  const lv = level(totalXp(sessions))
  const credit = credits(sessions, muscles)

  return (
    <main className="frame" data-testid="status-panel">
      <h1>STATUS</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!sessions.length && <p data-testid="empty-state">Nothing logged yet. Your stats will show here.</p>}
      <section className="card">
        <h2>{`Level ${lv.level}`}</h2>
        <p>{`${lv.into} / ${lv.next} XP`}</p>
        <p>{`Day streak ${dayStreak(sessions.map((s) => s.started_at), new Date())}`}</p>
      </section>
      <section className="card">
        <h2>Muscle ranks</h2>
        <ul className="ranks">
          {MUSCLES.map((m) => <li key={m} data-testid="muscle-rank">{`${muscleLabel(m)} ${tier(credit[m]) ?? '—'}`}</li>)}
        </ul>
      </section>
      <section className="card" data-testid="quest-picker">
        <h2>Quests</h2>
        {routines.length ? <>
          {routines.map((r) => (
            <label key={r.id} className="quest">
              <input type="radio" name="quest" checked={picked === r.id} onChange={() => pick(r.id)} />{r.name}
            </label>
          ))}
          <button type="button" disabled={busy || !picked} onClick={startQuest}>Start quest</button>
        </> : <p><a href="/routines">Make a routine to get quests</a></p>}
      </section>
      <p><a href="/routines">Workouts</a></p>
      <p><a href="/exercises">Exercises</a></p>
      <p><a href="/history">History</a></p>
      <button type="button" onClick={() => supabase.auth.signOut()}>Sign out</button>
      <p><a href="/privacy">Privacy</a></p>
    </main>
  )
}
