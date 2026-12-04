import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabase.ts'
import { navigate } from '../router.ts'
import { muscleLabel, type Progress } from '../progress.ts'
import { orcPrompt } from '../orc.ts'

type Checkin = { energy: number; soreness: number; plan_days: number }
type Motivation = { days_since: number | null; week_start: string; week_days: number; checkin: Checkin | null }
const SCALE = ['1', '2', '3', '4', '5']

const QUEST_KEY = 'grimrank:quest'
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const hh = (h: number) => `${String(h).padStart(2, '0')}:00`
const BLOCKED = 'Reminders need notifications allowed on an installed Grimrank app.'

// Daily workout reminder: one push subscription per browser, its row in push_subscription.
function Reminders() {
  const [hour, setHour] = useState(18)
  const [on, setOn] = useState<number | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    if (!('serviceWorker' in navigator) || typeof PushManager === 'undefined') return
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (!sub) return
        const { data } = await supabase.from('push_subscription').select('remind_hour').eq('endpoint', sub.endpoint).maybeSingle()
        if (!stale && data) setOn(data.remind_hour as number)
      })
    return () => { stale = true }
  }, [])

  async function turnOn() {
    setError(null)
    if (!('serviceWorker' in navigator) || typeof PushManager === 'undefined' || await Notification.requestPermission() !== 'granted') {
      setBlocked(true)
      return
    }
    setBusy(true)
    try {
      const reg = await navigator.serviceWorker.ready
      await (await reg.pushManager.getSubscription())?.unsubscribe()
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY })
      const { keys } = sub.toJSON()
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      const { error: err } = await supabase.from('push_subscription')
        .insert({ endpoint: sub.endpoint, p256dh: keys?.p256dh, auth: keys?.auth, tz, remind_hour: hour })
      if (err) { await sub.unsubscribe(); setError(err.message) } else { setBlocked(false); setOn(hour) }
    } catch (e) {
      setError(String(e))
    }
    setBusy(false)
  }

  async function turnOff() {
    setBusy(true)
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
    const { error: err } = sub ? await supabase.from('push_subscription').delete().eq('endpoint', sub.endpoint) : { error: null }
    await sub?.unsubscribe()
    setBusy(false)
    if (err) setError(err.message)
    else setOn(null)
  }

  return (
    <section className="card" data-testid="reminders">
      <h2>Workout reminders</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {on !== null ? <>
        <p data-testid="reminders-on">{`Reminders on at ${hh(on)}`}</p>
        <button type="button" disabled={busy} onClick={turnOff}>Turn off reminders</button>
      </> : <>
        <label>Reminder time
          <select value={hour} onChange={(e) => setHour(Number(e.target.value))}>
            {HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}
          </select>
        </label>
        <button type="button" disabled={busy} onClick={turnOn}>Turn on reminders</button>
        {blocked && <p data-testid="reminders-blocked">{BLOCKED}</p>}
      </>}
    </section>
  )
}

export function Status() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [empty, setEmpty] = useState(false)
  const [routines, setRoutines] = useState<{ id: string; name: string }[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [motivation, setMotivation] = useState<Motivation | null>(null)

  useEffect(() => {
    let stale = false
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    Promise.all([
      supabase.rpc('progress', { tz }),
      supabase.from('workout_session').select('id', { count: 'exact', head: true }).not('ended_at', 'is', null),
      supabase.from('routine').select('id, name').order('created_at'),
      supabase.rpc('motivation', { tz }),
    ]).then(([p, f, r, m]) => {
      if (stale) return
      setError(p.error?.message ?? f.error?.message ?? r.error?.message ?? m.error?.message ?? null)
      setProgress(p.data as Progress | null); setEmpty(f.count === 0)
      setMotivation(m.data as Motivation | null)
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

  async function saveCheckin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!motivation) return
    const form = new FormData(e.currentTarget)
    const checkin = { energy: Number(form.get('energy')), soreness: Number(form.get('soreness')), plan_days: Number(form.get('plan_days')) }
    setBusy(true)
    const { error: err } = await supabase.from('weekly_checkin').insert({ week_start: motivation.week_start, ...checkin })
    setBusy(false)
    if (err) setError(err.message)
    else setMotivation({ ...motivation, checkin })
  }

  const prompt = motivation && orcPrompt({ days_since: motivation.days_since, streak: progress?.streak ?? 0 })

  return (
    <main className="frame" data-testid="status-panel">
      <h1>STATUS</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {prompt && <section className="card orc-card" data-testid="orc-prompt" data-kind={prompt.kind}>
        <div className="orc-figure" role="img" aria-label="Orc">
          <img src="/orc/front_base.webp" alt="" />
          <img src="/orc/front_lines.webp" alt="" />
        </div>
        <p>{prompt.text}</p>
      </section>}
      {motivation && (motivation.checkin
        ? <p data-testid="week-plan">{`This week ${motivation.week_days} / ${motivation.checkin.plan_days} days`}</p>
        : <form className="card" data-testid="weekly-checkin" onSubmit={saveCheckin}>
          <h2>Weekly check-in</h2>
          {(['Energy', 'Soreness'] as const).map((g) => (
            <div key={g} role="radiogroup" aria-label={g} className="scale">
              <span>{g}</span>
              {SCALE.map((v) => <label key={v} className="quest"><input type="radio" name={g.toLowerCase()} value={v} required />{v}</label>)}
            </div>
          ))}
          <label>Days you plan to train<input type="number" name="plan_days" min={1} max={7} required /></label>
          <button type="submit" disabled={busy}>Save check-in</button>
        </form>)}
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
      <Reminders />
      <p><a href="/routines">Workouts</a></p>
      <p><a href="/exercises">Exercises</a></p>
      <p><a href="/history">History</a></p>
      <p><a href="/dashboard">Dashboard</a></p>
      <p><a href="/body">Body</a></p>
      <p><a href="/profile">Profile</a></p>
      <p><a href="/leaderboard">Leaderboard</a></p>
      <p><a href="/feed">Feed</a></p>
      <p><a href="/guild">Guild</a></p>
      <p><a href="/food">Food</a></p>
      <button type="button" onClick={() => supabase.auth.signOut()}>Sign out</button>
      <p><a href="/privacy">Privacy</a></p>
    </main>
  )
}
