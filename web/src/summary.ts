export type SummarySet = { exercise: string; weight_kg: number | null; reps: number }

export const volume = (sets: Pick<SummarySet, 'weight_kg' | 'reps'>[]): number =>
  sets.reduce((v, s) => v + (s.weight_kg ?? 0) * s.reps, 0)

// Clamped at 0 so a client clock slightly behind the server never shows a negative duration.
export const durationMinutes = (startedAt: string, endedAt: string): number =>
  Math.max(0, Math.floor((Date.parse(endedAt) - Date.parse(startedAt)) / 60000))

// Heaviest weighted set per exercise, in first-seen order; bodyweight sets are skipped.
function heaviest(sets: SummarySet[]) {
  const m = new Map<string, number>()
  for (const s of sets) if (s.weight_kg !== null) m.set(s.exercise, Math.max(m.get(s.exercise) ?? -Infinity, s.weight_kg))
  return m
}

// current: this session's sets; earlier: sets from the user's earlier finished sessions.
export function prs(current: SummarySet[], earlier: SummarySet[]): { exercise: string; weight_kg: number }[] {
  const before = heaviest(earlier)
  return [...heaviest(current)]
    .filter(([e, w]) => before.has(e) && w > before.get(e)!)
    .map(([exercise, weight_kg]) => ({ exercise, weight_kg }))
}

export const setLine = (s: { set_number: number; weight_kg: number | null; reps: number }) =>
  `${s.set_number} · ${s.weight_kg === null ? 'BW' : `${s.weight_kg} kg`} × ${s.reps}`
