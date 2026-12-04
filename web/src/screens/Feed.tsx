import { useEffect, useState } from 'react'
import { supabase } from '../supabase.ts'

type Item = { username: string; display_name: string; ended_at: string; sets: number; volume_kg: number; xp: number }

export function Feed() {
  const [hasProfile, setHasProfile] = useState<boolean | null>(null)
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('profile').select('id').maybeSingle().then(async ({ data, error: err }) => {
      if (err) { setError(err.message); return }
      setHasProfile(!!data)
      if (!data) return
      const feed = await supabase.rpc('activity_feed')
      if (feed.error) setError(feed.error.message)
      else setItems(feed.data as Item[])
    })
  }, [])

  return (
    <main className="frame">
      <h1>FEED</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {hasProfile === false && <><p>Make a profile to see your feed.</p><p><a href="/profile">Profile</a></p></>}
      {items?.length === 0 && <p>No workouts from you or your friends yet.</p>}
      {items && items.length > 0 && <ul className="feed">
        {items.map((it) => (
          <li key={`${it.username}-${it.ended_at}`} data-testid="feed-item" data-username={it.username}>
            <p>{`${it.display_name} finished a workout`}</p>
            <p className="feed-meta">
              <span>{new Date(it.ended_at).toLocaleDateString()}</span>
              <span>{`${it.sets} sets`}</span>
              <span>{`${Number(it.volume_kg)} kg`}</span>
              <span>{`+${it.xp} XP`}</span>
            </p>
          </li>
        ))}
      </ul>}
      <p><a href="/status">Status</a></p>
    </main>
  )
}
