import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'
import { Page } from '../holo.tsx'

type Scope = 'friends' | 'everyone'
type Row = { rank: number; username: string; display_name: string; week_xp: number; level: number; is_me: boolean }

export function Leaderboard() {
  const [scope, setScope] = useState<Scope>('friends')
  const [hasProfile, setHasProfile] = useState<boolean | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('profile').select('id').maybeSingle().then(({ data, error: err }) => {
      if (err) setError(err.message)
      else setHasProfile(!!data)
    })
  }, [])

  useEffect(() => {
    if (!hasProfile) return
    let stale = false
    supabase.rpc('leaderboard', { p_scope: scope }).then(({ data, error: err }) => {
      if (stale) return
      if (err) setError(err.message)
      else { setError(null); setRows(data as Row[]) }
    })
    return () => { stale = true }
  }, [hasProfile, scope])

  return (
    <Page title="LEADERBOARD" scene={3} tab="/feed" className="board-page">
      {error && <p className="error panel" role="alert">{error}</p>}
      {hasProfile === false && <section className="panel"><p>Make a profile to join leaderboards.</p><a className="primary" href="/profile">Profile</a></section>}
      {hasProfile && <>
        <div className="scope" role="group" aria-label="Scope">
          {(['friends', 'everyone'] as Scope[]).map((s) => (
            <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)}>{s === 'friends' ? 'Friends' : 'Everyone'}</button>
          ))}
        </div>
        <section className="panel">
          <p className="label">✧ Ranking</p>
          <h2>This week</h2>
          {!rows.length && <p className="muted">No one ranked yet.</p>}
          <ol className="board">
            {rows.map((r) => (
              <li key={r.username} data-testid="leaderboard-row" data-username={r.username} data-rank={r.rank} data-me={r.is_me ? 'true' : undefined}>
                <span className="board-rank">{r.rank}</span>
                <span className="board-name">{r.rank === 1 && <img className="crown" src="/guardian/champion.webp" alt="" />}{r.display_name} <small>{r.username}</small></span>
                <span>{`${r.week_xp} XP`}</span>
                <span>{`Lv ${r.level}`}</span>
              </li>
            ))}
          </ol>
        </section>
      </>}
    </Page>
  )
}
