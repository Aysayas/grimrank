import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabase.ts'
import { Page } from '../holo.tsx'

type Visibility = 'public' | 'friends' | 'private'
const VISIBILITY: { value: Visibility; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'friends', label: 'Friends only' },
  { value: 'private', label: 'Private' },
]
const HIDDEN: Record<Visibility, string> = {
  public: '',
  friends: 'This profile is visible to friends only.',
  private: 'This profile is private.',
}

type View = { username: string; visibility: Visibility; display_name: string | null; friend_count: number | null; friendship: 'none' | 'outgoing' | 'incoming' | 'friends' | 'self' }
type FriendRow = { username: string; display_name: string | null; status: 'pending' | 'accepted'; direction: 'outgoing' | 'incoming' }
type Friend = FriendRow & { requester: string; addressee: string }

// Someone else's profile, as profile_view allows the caller to see it.
function ProfileView({ username }: { username: string }) {
  const [view, setView] = useState<View | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data, error: err } = await supabase.rpc('profile_view', { p_username: username })
    if (err) setError(err.message)
    else setView(data as View | null)
  }
  useEffect(() => { load() }, [username])

  async function send() {
    setError(null)
    const { error: err } = await supabase.rpc('send_friend_request', { p_username: username })
    if (err) setError(err.message)
    else await load()
  }

  return (
    <Page title="PROFILE" scene={1} tab="/profile" className="profile">
      {error && <p className="error panel" role="alert">{error}</p>}
      {view === null && <p className="panel">Profile not found.</p>}
      {view && <section className="panel player-card" data-testid="profile-view" data-username={view.username} data-visibility={view.visibility}>
        <p className="label">✧ Player</p>
        <h2>{view.username}</h2>
        {view.display_name !== null ? <>
          <p>{view.display_name}</p>
          <p>{`${view.friend_count} friends`}</p>
        </> : <p>{HIDDEN[view.visibility]}</p>}
        {view.friendship === 'none' && <button type="button" onClick={send}>Send request</button>}
        {view.friendship === 'outgoing' && <p>Request sent</p>}
      </section>}
      <a className="primary" href="/profile">My profile</a>
    </Page>
  )
}

function MyProfile() {
  const [exists, setExists] = useState<boolean | null>(null)
  const [username, setUsername] = useState('')
  const [name, setName] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('friends')
  const [friends, setFriends] = useState<Friend[]>([])
  const [add, setAdd] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // my_friends has usernames, the friendship select has ids; both are ordered by the other side's id, so they pair up.
  // Postgres orders uuids bytewise, which matches comparing their lowercase text.
  async function loadFriends() {
    const me = (await supabase.auth.getSession()).data.session?.user.id
    const [f, r] = await Promise.all([supabase.rpc('my_friends'), supabase.from('friendship').select('requester,addressee,status')])
    if (f.error || r.error) { setError((f.error ?? r.error)!.message); return }
    const named = f.data as FriendRow[]
    const rows = (r.data as { requester: string; addressee: string; status: string }[])
      .map((x) => ({ ...x, other: x.requester === me ? x.addressee : x.requester }))
      .sort((a, b) => (a.other < b.other ? -1 : 1))
    const paired = rows.length === named.length && rows.every((x, i) => x.status === named[i].status && (x.requester === me) === (named[i].direction === 'outgoing'))
    if (!paired) { setError('Friends changed while loading. Reload the page.'); return }
    setFriends(named.map((n, i) => ({ ...n, requester: rows[i].requester, addressee: rows[i].addressee })))
  }

  useEffect(() => {
    supabase.from('profile').select('username,display_name,visibility').maybeSingle().then(({ data, error: err }) => {
      if (err) { setError(err.message); return }
      setExists(!!data)
      if (data) {
        setUsername(data.username); setName(data.display_name); setVisibility(data.visibility as Visibility)
        loadFriends()
      }
    })
  }, [])

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true); setError(null)
    const { error: err } = await supabase.from('profile').upsert({ username, display_name: name.trim(), visibility }, { onConflict: 'id' })
    setBusy(false)
    if (err) { setError(err.message); return }
    if (!exists) { setExists(true); loadFriends() }
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true); setError(null)
    const { error: err } = await supabase.rpc('send_friend_request', { p_username: add.trim().toLowerCase() })
    setBusy(false)
    if (err) setError(err.message)
    else { setAdd(''); await loadFriends() }
  }

  async function act(f: Friend, accept: boolean) {
    setBusy(true); setError(null)
    const rows = supabase.from('friendship')
    const q = accept ? rows.update({ status: 'accepted' }) : rows.delete()
    const { error: err } = await q.eq('requester', f.requester).eq('addressee', f.addressee)
    setBusy(false)
    if (err) setError(err.message)
    else await loadFriends()
  }

  const incoming = friends.filter((f) => f.status === 'pending' && f.direction === 'incoming')
  const sent = friends.filter((f) => f.status === 'pending' && f.direction === 'outgoing')
  const accepted = friends.filter((f) => f.status === 'accepted')

  return (
    <Page title="PROFILE" scene={1} tab="/profile" className="profile">
      {error && <p className="error panel" role="alert">{error}</p>}
      {exists !== null && <form className="panel player-card" onSubmit={save}>
        <p className="label">✧ Player</p>
        <h2>Player card</h2>
        {exists === false && <p>Make a profile so friends can find you.</p>}
        <label htmlFor="p-username">Username</label>
        <input id="p-username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} pattern="[a-z0-9_]{3,20}" required />
        <label htmlFor="p-name">Display name</label>
        <input id="p-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        <label htmlFor="p-visibility">Visibility</label>
        <select id="p-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>
          {VISIBILITY.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
        </select>
        <button type="submit" className="primary" disabled={busy}>Save profile</button>
      </form>}
      {exists && <>
        <form className="panel" onSubmit={send}>
          <h2>Add friend</h2>
          <label htmlFor="p-add">Friend's username</label>
          <input id="p-add" value={add} onChange={(e) => setAdd(e.target.value)} required />
          <button type="submit" disabled={busy}>Send request</button>
        </form>
        <section className="panel">
          <h2>Friend requests</h2>
          {!incoming.length && <p className="muted">No requests.</p>}
          <ul className="friend-list">
            {incoming.map((f) => (
              <li key={f.username} data-testid="friend-request" data-username={f.username}>
                <span>{f.display_name ?? f.username}</span>
                <button type="button" disabled={busy} onClick={() => act(f, true)}>Accept</button>
                <button type="button" disabled={busy} onClick={() => act(f, false)}>Decline</button>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h2>Sent requests</h2>
          {!sent.length && <p className="muted">None waiting.</p>}
          <ul className="friend-list">
            {sent.map((f) => (
              <li key={f.username} data-testid="sent-request" data-username={f.username}>
                <span>{f.display_name ?? f.username}</span>
                <button type="button" disabled={busy} onClick={() => act(f, false)}>Cancel</button>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h2>Friends</h2>
          {accepted.length ? <ul className="friend-list">
            {accepted.map((f) => (
              <li key={f.username} data-testid="friend" data-username={f.username}>
                <a href={`/profile?u=${f.username}`}>{f.display_name ?? f.username}</a>
                <button type="button" disabled={busy} onClick={() => act(f, false)}>Remove</button>
              </li>
            ))}
          </ul> : <p className="muted">No friends yet.</p>}
        </section>
      </>}
      <section className="panel">
        <h2>Account</h2>
        <div className="links">
          <a href="/privacy">Privacy</a>
          <button type="button" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </section>
    </Page>
  )
}

export function Profile() {
  const u = new URLSearchParams(window.location.search).get('u')
  return u ? <ProfileView username={u} /> : <MyProfile />
}
