import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { navigate } from '../router.ts'
import { muscleLabel, type Progress } from '../progress.ts'

const QUEST_KEY = 'grimrank:quest'

export function Status() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [empty, setEmpty] = useState(false)
  const [routines, setRoutines] = useState<{ id: string; name: string }[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    Promise.all([
      supabase.rpc('progress', { tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      supabase.from('workout_session').select('id', { count: 'exact', head: true }).not('ended_at', 'is', null),
      supabase.from('routine').select('id, name').order('created_at'),
    ]).then(([p, f, r]) => {
      if (stale) return
      setError(p.error?.message ?? f.error?.message ?? r.error?.message ?? null)
      setProgress(p.data as Progress | null); setEmpty(f.count === 0)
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

  return (
    <main className="frame" data-testid="status-panel">
      <h1>STATUS</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {empty && <p data-testid="empty-state">Nothing logged yet. Your stats will show here.</p>}
      {progress && <>
        <section className="card">
          <h2>{`Level ${progress.level}`}</h2>
          <p>{`${progress.xp_into} / ${progress.xp_next} XP`}</p>
          <p>{`Day streak ${progress.streak}`}</p>
        </section>
        <section className="card">
          <h2>Muscle ranks</h2>
          <ul className="ranks">
            {progress.ranks.map((r) => <li key={r.muscle} data-testid="muscle-rank">{`${muscleLabel(r.muscle)} ${r.tier ?? '—'}`}</li>)}
          </ul>
        </section>
      </>}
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
