import { supabase } from '../supabase.ts'

export function Status() {
  return (
    <main className="frame" data-testid="status-panel">
      <h1>STATUS</h1>
      <p data-testid="empty-state">Nothing logged yet. Your stats will show here.</p>
      <p><a href="/routines">Workouts</a></p>
      <p><a href="/exercises">Exercises</a></p>
      <p><a href="/history">History</a></p>
      <button type="button" onClick={() => supabase.auth.signOut()}>Sign out</button>
      <p><a href="/privacy">Privacy</a></p>
    </main>
  )
}
