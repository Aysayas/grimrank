export type OrcPrompt = { kind: 'first' | 'done' | 'rest' | 'streak-risk' | 'missed'; text: string }

// Rules from slice 16: a streak breaks after 3 days off (progress's 4-day gap), so day 3 is the last warning.
export function orcPrompt({ days_since, streak }: { days_since: number | null; streak: number }): OrcPrompt {
  if (days_since === null) return { kind: 'first', text: 'No sets logged yet. Start a quest and wake the orc.' }
  if (days_since === 0) return { kind: 'done', text: 'Trained today. The orc approves.' }
  if (days_since === 1) return { kind: 'rest', text: 'Rest day earned. Back at it tomorrow.' }
  if (days_since === 3 && streak > 0) return { kind: 'streak-risk', text: `Train today or your ${streak}-day streak breaks.` }
  return { kind: 'missed', text: `${days_since} days since your last session. Back under the bar.` }
}

// Which per-view muscle masks exist in web/public/orc (copied from Ascend).
export const ORC_MASKS = {
  front: ['abs', 'adductors', 'biceps', 'calves', 'chest', 'forearms', 'front_delts', 'glutes', 'quads', 'side_delts', 'tibialis', 'traps'],
  back: ['abs', 'adductors', 'calves', 'forearms', 'glutes', 'hamstrings', 'lats', 'lower_back', 'rear_delts', 'side_delts', 'tibialis', 'traps', 'triceps', 'upper_back'],
} as const
