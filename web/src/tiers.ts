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
