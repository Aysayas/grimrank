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

export const muscleLabel = (m: string) => m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' ')

export function credits(sessions: ProgressSession[], muscles: MuscleMap): Record<Muscle, number> {
  const c = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>
  for (const s of sessions) for (const ex of s.sets) for (const m of muscles[ex] ?? []) c[m.muscle] += m.role === 'direct' ? 1 : 0.5
  return c
}

// Tier k needs 1 + 5·k(k+1)/2 credited sets.
export function tier(credited: number): string | null {
  let k = -1
  while (k + 1 < TIERS.length && credited >= 1 + (5 * (k + 1) * (k + 2)) / 2) k++
  return k < 0 ? null : TIERS[k]
}

export function sessionXp(s: ProgressSession): { xp: number; quest: boolean } {
  const quest = !!s.routine?.length && s.routine.every((e) => s.sets.includes(e))
  return { xp: 20 * s.sets.length + (quest ? 50 : 0), quest }
}

export const totalXp = (sessions: ProgressSession[]) => sessions.reduce((t, s) => t + sessionXp(s).xp, 0)

export function level(xp: number): { level: number; into: number; next: number } {
  let l = 1
  while (xp >= 100 * l) xp -= 100 * l++
  return { level: l, into: xp, next: 100 * l }
}

// The reward of finished session `id`, comparing all sessions up to it (by ended_at) with those before it.
export function reward(sessions: ProgressSession[], id: string, muscles: MuscleMap): Reward {
  const sorted = [...sessions].sort((a, b) => Date.parse(a.ended_at) - Date.parse(b.ended_at))
  const i = sorted.findIndex((s) => s.id === id)
  if (i < 0) throw new Error(`session ${id} is not a finished session`)
  const before = sorted.slice(0, i), after = sorted.slice(0, i + 1)
  const cb = credits(before, muscles), ca = credits(after, muscles)
  const lb = level(totalXp(before)).level, la = level(totalXp(after)).level
  return {
    ...sessionXp(sorted[i]), level: la, levelUp: la > lb,
    rankUps: MUSCLES.filter((m) => tier(cb[m]) !== tier(ca[m])).map((m) => ({ muscle: m, tier: tier(ca[m])! })),
  }
}

// Local calendar day number; Date.UTC on local parts keeps DST shifts out.
const dayNo = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5

export function dayStreak(startedAt: string[], today: Date): number {
  const days = [...new Set(startedAt.map((t) => dayNo(new Date(t))))].sort((a, b) => a - b)
  if (!days.length) return 0
  let start = days[0]
  for (let i = 1; i < days.length; i++) if (days[i] - days[i - 1] >= 4) start = days[i]
  const t = dayNo(today)
  return t - days[days.length - 1] <= 3 ? t - start + 1 : 0
}
