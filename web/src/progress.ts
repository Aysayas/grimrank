// Enum order of public.muscle.
export const MUSCLES = [
  'chest', 'upper_back', 'lats', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps',
  'forearms', 'abs', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves', 'tibialis',
] as const
export type Muscle = (typeof MUSCLES)[number]

// Results of the public.progress and public.session_reward SQL functions.
export type Progress = { xp: number; level: number; xp_into: number; xp_next: number; streak: number; ranks: { muscle: Muscle; tier: string | null; credited: number }[] }
export type Reward = { xp: number; quest: boolean; level: number; level_up: boolean; rank_ups: { muscle: Muscle; tier: string }[] }

export const muscleLabel = (m: string) => m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' ')
