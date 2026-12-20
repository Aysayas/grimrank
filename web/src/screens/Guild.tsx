import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { supabase } from '../supabase.ts'
import { Page } from '../holo.tsx'

type Member = { username: string; display_name: string | null; week_sets: number; is_owner: boolean }
type GuildView = { name: string; owner_username: string; is_owner: boolean; target_sets: number; week_sets: number; members: Member[] }

export function Guild() {
  const [hasProfile, setHasProfile] = useState<boolean | null>(null)
  const [guild, setGuild] = useState<GuildView | null | undefined>(undefined)
  const [name, setName] = useState('')
  const [reason, setReason] = useState('')
  const [reported, setReported] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data, error: err } = await supabase.rpc('my_guild')
    if (err) setError(err.message)
    else setGuild(data as GuildView | null)
  }

  useEffect(() => {
    supabase.from('profile').select('id').maybeSingle().then(({ data, error: err }) => {
      if (err) { setError(err.message); return }
      setHasProfile(!!data)
      if (data) load()
    })
  }, [])

  // Runs one guild RPC, shows its error, then reloads the guild.
  async function call(fn: string, args: object = {}) {
    setBusy(true); setError(null)
    const { error: err } = await supabase.rpc(fn, args)
    setBusy(false)
    if (err) { setError(err.message); return false }
    await load()
    return true
  }

  function submitName(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    call(submitter?.value === 'join' ? 'join_guild' : 'create_guild', { p_name: name })
  }

  async function report(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (guild && await call('report_guild', { p_name: guild.name, p_reason: reason })) { setReason(''); setReported(true) }
  }

  const done = guild ? guild.week_sets >= guild.target_sets : false

  return (
    <Page title="GUILD" scene={3} tab="/feed" className="guild-page">
      {error && <p className="error panel" role="alert">{error}</p>}
      {hasProfile === false && <section className="panel"><p>Make a profile to join a guild.</p><a className="primary" href="/profile">Profile</a></section>}
      {hasProfile && guild === null && <form className="panel" onSubmit={submitName}>
        <p>You are not in a guild.</p>
        <label htmlFor="g-name">Guild name</label>
        <input id="g-name" value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={30} required />
        <div className="guild-actions">
          <button type="submit" className="primary" value="create" disabled={busy}>Create guild</button>
          <button type="submit" value="join" disabled={busy}>Join guild</button>
        </div>
      </form>}
      {guild && <>
        <section className="panel">
          <p className="label">✧ Guild</p>
          <div className="guild-head"><img className="crest" src="/guardian/guild.webp" alt="" /><h2 data-testid="guild" data-name={guild.name}>{guild.name}</h2></div>
          <p className="guild-owner">{`Owner ${guild.owner_username}`}</p>
          <div className="guild-quest" data-testid="guild-quest" data-done={guild.week_sets} data-target={guild.target_sets}>
            <p>{`Weekly quest: ${guild.week_sets} / ${guild.target_sets} sets`}</p>
            <div className="guild-bar" style={{ '--fill': `${Math.min(100, (100 * guild.week_sets) / guild.target_sets)}%` } as CSSProperties}><span /></div>
            {done && <p className="guild-done">Quest complete</p>}
          </div>
        </section>
        <section className="panel">
          <h2>Members</h2>
          <ul className="guild-members">
            {guild.members.map((m) => (
              <li key={m.username} data-testid="guild-member" data-username={m.username} data-sets={m.week_sets}>
                <span className="guild-name">{m.display_name && <>{m.display_name} </>}<small>{m.username}</small>{m.is_owner && <small> · owner</small>}</span>
                <span>{`${m.week_sets} sets`}</span>
                {guild.is_owner && !m.is_owner && <button type="button" disabled={busy} onClick={() => call('kick_member', { p_username: m.username })}>Kick</button>}
              </li>
            ))}
          </ul>
          <button type="button" disabled={busy} onClick={() => call('leave_guild')}>Leave guild</button>
        </section>
        <form className="panel quiet" onSubmit={report}>
          <h2>Report guild</h2>
          <label htmlFor="g-reason">Reason</label>
          <input id="g-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required />
          <button type="submit" disabled={busy}>Send report</button>
          {reported && <p>Report sent.</p>}
        </form>
      </>}
    </Page>
  )
}
