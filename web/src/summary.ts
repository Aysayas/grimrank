export type SummarySet = { exercise: string; weight_kg: number | null; reps: number }

export function volume(_sets: Pick<SummarySet, 'weight_kg' | 'reps'>[]): number {
  throw new Error('not implemented')
}

export function durationMinutes(_startedAt: string, _endedAt: string): number {
  throw new Error('not implemented')
}

// current: this session's sets; earlier: sets from the user's earlier finished sessions.
export function prs(_current: SummarySet[], _earlier: SummarySet[]): { exercise: string; weight_kg: number }[] {
  throw new Error('not implemented')
}
