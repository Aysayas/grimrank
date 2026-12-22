import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { supabase } from '../supabase.ts'
import { navigate } from '../router.ts'
import { muscleLabel, type Progress } from '../progress.ts'
import { ORC_MASKS, orcPrompt } from '../orc.ts'
import { tierColor } from '../tiers.ts'
import { Meter, Sky, Tabs } from '../holo.tsx'
import { GuardianFrame, GuardianMark, NearRankPreview, WeeklyPortrait, nearRank, useGuardianKind } from '../guardian.tsx'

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
    <section className="reminders" data-testid="reminders">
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

type Rank = Progress['ranks'][number]
type View = 'front' | 'back'

function OrcLayers({ view, ranks }: { view: View; ranks: Rank[] }) {
  return <>
    <img src={`/orc/${view}_base.webp`} alt="" />
    {ranks.filter((r) => r.tier && (ORC_MASKS[view] as readonly string[]).includes(r.muscle)).map((r) => {
      const color = tierColor(r.tier)!
      const url = `url(/orc/${view}_${r.muscle}.webp)`
      return <i key={r.muscle} style={{ backgroundColor: color, maskImage: url, WebkitMaskImage: url, filter: `drop-shadow(0 0 5px ${color})` }} />
    })}
    <img src={`/orc/${view}_lines.webp`} alt="" />
  </>
}

const EXPLORE = [['/routines', 'Workouts'], ['/exercises', 'Exercises'], ['/body', 'Body'], ['/feed', 'Feed'],
  ['/guild', 'Guild'], ['/leaderboard', 'Leaderboard']]

export function Status() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [empty, setEmpty] = useState(false)
  const [routines, setRoutines] = useState<{ id: string; name: string; routine_exercise: { count: number }[] }[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [motivation, setMotivation] = useState<Motivation | null>(null)
  const [name, setName] = useState<string | null>(null)
  const [view, setView] = useState<View>('front')

  useEffect(() => {
    let stale = false
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    Promise.all([
      supabase.rpc('progress', { tz }),
      supabase.from('workout_session').select('id', { count: 'exact', head: true }).not('ended_at', 'is', null),
      supabase.from('routine').select('id, name, routine_exercise(count)').order('created_at'),
      supabase.rpc('motivation', { tz }),
      supabase.from('profile').select('display_name').maybeSingle(),
    ]).then(([p, f, r, m, pr]) => {
      if (stale) return
      setError(p.error?.message ?? f.error?.message ?? r.error?.message ?? m.error?.message ?? null)
      setProgress(p.data as Progress | null); setEmpty(f.count === 0)
      setMotivation(m.data as Motivation | null)
      setName(pr.data?.display_name ?? null)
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
  const quest = routines.find((r) => r.id === picked)
  const moves = quest?.routine_exercise[0]?.count ?? 0
  const top = progress ? [...progress.ranks].sort((a, b) => b.credited - a.credited).slice(0, 3).filter((r) => r.credited > 0) : []
  const best = top.find((r) => r.tier)
  const loading = !progress && !error
  const guardian = useGuardianKind(motivation?.days_since, progress?.ranks, !!motivation && (!!progress || !!error))
  const near = guardian === 'near' && progress ? nearRank(progress.ranks) : null

  return (
    <div className="holo status">
      <Sky />
      <header className="holo-top">
        <h1>STATUS</h1>
        <span>✧ Grimrank</span>
      </header>
      <main>
        {error && <p className="error panel" role="alert">{error}</p>}
        <div className="hero">
          <div>
            <section className="panel player" data-testid="status-panel" aria-busy={loading}>
              <h2>Player overview</h2>
              <dl className="sys-id">
                <div><dt>Name</dt><dd className="name">{name ?? 'Player'}</dd></div>
                <div><dt>Job</dt><dd>Hunter</dd></div>
                <div><dt>Title</dt><dd data-testid="player-title">{best ? `${best.tier}-rank ${muscleLabel(best.muscle)}` : 'None'}</dd></div>
              </dl>
              {empty && <p data-testid="empty-state">Nothing logged yet. Your stats will show here.</p>}
              {progress ? <>
                <div className="row lvl"><span>{`Level ${progress.level}`}</span><b>{`${progress.xp_into} / ${progress.xp_next} XP`}</b></div>
                <div className="track xp-cells" role="progressbar" aria-label="XP to next level" aria-valuemin={0}
                  aria-valuemax={progress.xp_next} aria-valuenow={progress.xp_into} style={{ '--tone': 'var(--ice)' } as CSSProperties}>
                  <i style={{ '--fill': `${Math.floor((10 * progress.xp_into) / progress.xp_next) * 10}%` } as CSSProperties} />
                </div>
                <div className="row"><span>Day streak</span> <b>{progress.streak}</b></div>
              </> : loading && <p className="muted">Reading your stats…</p>}
              <a className="primary" href="/dashboard">View ranks</a>
            </section>
          </div>

          <div className="figure">
            <div className={`orc ${view}`} role="img" aria-label={`Orc, ${view} view, muscles coloured by rank`}
              style={{ '--outline': `url(/orc/${view}_base.webp)` } as CSSProperties}>
              <OrcLayers view={view} ranks={progress?.ranks ?? []} />
              <div className="slice" aria-hidden="true"><OrcLayers view={view} ranks={progress?.ranks ?? []} /></div>
            </div>
            <button type="button" className="turn" onClick={() => setView(view === 'front' ? 'back' : 'front')}>
              {`↻ Show ${view === 'front' ? 'back' : 'front'}`}
            </button>
            {prompt && <GuardianFrame open={guardian === 'return'}>
              <p className="orc-say" data-testid="orc-prompt" data-kind={prompt.kind}><GuardianMark />{prompt.text}</p>
            </GuardianFrame>}
            {near && <NearRankPreview near={near} />}
          </div>

          <div>
            <section className="panel" data-testid="quest-picker">
              <h2>Today</h2>
              {routines.length ? <>
                <p className="label">Daily quest</p>
                <p className="quest-name">{quest?.name}</p>
                <ul className="goals" data-testid="quest-goals">
                  <li><span>{`Clear every exercise (${moves})`}</span><b>{`[${motivation?.days_since === 0 ? 1 : 0}/1]`}</b></li>
                  {motivation?.checkin && <li><span>Weekly plan</span><b>{`[${motivation.week_days}/${motivation.checkin.plan_days}]`}</b></li>}
                </ul>
                {prompt?.kind === 'streak-risk' && <p className="sys-warn">{`Warning: ${prompt.text}`}</p>}
                <p className="quest-reward"><span>Reward</span>+50 XP bonus · 20 XP a set</p>
                <button type="button" className="primary" disabled={busy || !picked} onClick={startQuest}>Start quest</button>
                <fieldset className="quests">
                  <legend>{routines.length > 1 ? 'Choose another quest' : 'Quest'}</legend>
                  {routines.map((r) => (
                    <label key={r.id} className="quest">
                      <input type="radio" name="quest" checked={picked === r.id} onChange={() => pick(r.id)} />{r.name}
                    </label>
                  ))}
                </fieldset>
              </> : <p><a href="/routines">Make a routine to get quests</a></p>}
            </section>
            <section className="panel">
              <h2>Muscle ranks</h2>
              {top.length ? top.map((r) => <Meter key={r.muscle} rank={r} />)
                : <p className="muted">Log sets to rank your muscles.</p>}
              {progress && <details className="all">
                <summary>All muscles</summary>
                {progress.ranks.map((r) => <Meter key={r.muscle} rank={r} testid="muscle-rank" />)}
              </details>}
            </section>
          </div>
        </div>

        <div className="wide">
          <section className="panel">
            <h2>This week</h2>
            {motivation && <div className="g-weekly-wrap">{guardian === 'weekly' && <WeeklyPortrait />}{motivation.checkin
              ? <p data-testid="week-plan">{`This week ${motivation.week_days} / ${motivation.checkin.plan_days} days`}</p>
              : <form data-testid="weekly-checkin" onSubmit={saveCheckin}>
                <h3>Weekly check-in</h3>
                {(['Energy', 'Soreness'] as const).map((g) => (
                  <div key={g} role="radiogroup" aria-label={g} className="scale">
                    <span>{g}</span>
                    {SCALE.map((v) => <label key={v} className="quest"><input type="radio" name={g.toLowerCase()} value={v} required />{v}</label>)}
                  </div>
                ))}
                <label>Days you plan to train<input type="number" name="plan_days" min={1} max={7} required /></label>
                <button type="submit" disabled={busy}>Save check-in</button>
              </form>}</div>}
            <Reminders />
            <div className="links"><a href="/dashboard">Dashboard</a><a href="/history">History</a></div>
          </section>
          <section className="panel">
            <h2>Explore</h2>
            <div className="links">{EXPLORE.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</div>
            <div className="links">
              <a href="/privacy">Privacy</a>
              <button type="button" onClick={() => supabase.auth.signOut()}>Sign out</button>
            </div>
          </section>
        </div>
      </main>
      <Tabs current="/status" />
    </div>
  )
}
