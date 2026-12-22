// Ascend's tier letter colours (copied from fitness-app web/src/lib/tiers.ts).
const hex = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16))
const lerp = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

const COLORS: Record<string, string> = {
  F: '#8d96a6', E: '#a7b0c0', D: '#2f6fd6', C: '#2fa6cf', 'C+': '#2fd2c2', B: '#2ccf6a', 'B+': '#54da48', A: '#8fe33a', 'A+': '#c4ea2e',
  SR: '#ff8a2f', 'SR+': '#ff8a2f', SSR: '#e07aff', 'SSR+': '#e07aff', UR: '#ff8ae0', 'UR+': '#ff8ae0',
  LR: '#ff4040', 'LR+': '#ff4040', MR: '#c977ff', 'MR+': '#c977ff', X: '#ffd0d0', XX: '#ffd0d0', XXX: '#ffd0d0', EX: '#ff6b6b', DX: '#ff6b6b',
}
;['S-', 'S', 'S+', 'SS-', 'SS', 'SS+', 'SSS-', 'SSS', 'SSS+'].forEach((k, i) => { COLORS[k] = lerp('#ffe14a', '#ff2626', i / 8) })

export const tierColor = (tier: string | null): string | null => (tier === null ? null : COLORS[tier] ?? null)

// public.tier_for's ladder: tier k (F = 0) starts at 1 + 5·k(k+1)/2 credited sets, capped at DX.
export const LADDER = ['F', 'E', 'D', 'C', 'C+', 'B', 'B+', 'A', 'A+', 'S-', 'S', 'S+', 'SS-', 'SS', 'SS+', 'SSS-', 'SSS', 'SSS+',
  'SR', 'SR+', 'SSR', 'SSR+', 'UR', 'UR+', 'LR', 'LR+', 'MR', 'MR+', 'X', 'XX', 'XXX', 'EX', 'DX'] as const
export const tierStart = (k: number) => (k < 0 ? 0 : 1 + 5 * k * (k + 1) / 2)

// Share of the way from the current tier to the next, 0..1; full at DX.
export function tierFill(tier: string | null, credited: number): number {
  const k = tier === null ? -1 : LADDER.indexOf(tier as (typeof LADDER)[number])
  if (k === LADDER.length - 1) return 1
  return Math.max(0, Math.min(1, (credited - tierStart(k)) / (tierStart(k + 1) - tierStart(k))))
}
