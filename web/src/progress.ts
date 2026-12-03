// Enum order of public.muscle.
export const MUSCLES = [
  'chest', 'upper_back', 'lats', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps',
  'forearms', 'abs', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves', 'tibialis',
] as const
export type Muscle = (typeof MUSCLES)[number]

// Ascend's tier ladder, F (index 0) to DX (index 32).
export const TIERS = [
  'F', 'E', 'D', 'C', 'C+', 'B', 'B+', 'A', 'A+', 'S-', 'S', 'S+', 'SS-', 'SS', 'SS+', 'SSS-', 'SSS', 'SSS+',
  'SR', 'SR+', 'SSR', 'SSR+', 'UR', 'UR+', 'LR', 'LR+', 'MR', 'MR+', 'X', 'XX', 'XXX', 'EX', 'DX',
] as const

export type MuscleMap = Record<string, { muscle: Muscle; role: 'direct' | 'indirect' }[]>
// A finished session: `sets` holds the exercise id of each logged set; `routine` the routine's exercise ids, or null.
export type ProgressSession = { id: string; started_at: string; ended_at: string; routine: string[] | null; sets: string[] }
export type Reward = { xp: number; quest: boolean; level: number; levelUp: boolean; rankUps: { muscle: Muscle; tier: string }[] }

const todo = (): never => { throw new Error('not implemented') }

export const credits = (_sessions: ProgressSession[], _muscles: MuscleMap): Record<Muscle, number> => todo()
export const tier = (_credited: number): string | null => todo()
export const sessionXp = (_session: ProgressSession): { xp: number; quest: boolean } => todo()
export const totalXp = (_sessions: ProgressSession[]): number => todo()
export const level = (_xp: number): { level: number; into: number; next: number } => todo()
export const reward = (_sessions: ProgressSession[], _id: string, _muscles: MuscleMap): Reward => todo()
export const dayStreak = (_startedAt: string[], _today: Date): number => todo()
