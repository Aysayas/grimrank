import { muscleLabel, type Reward } from './progress.ts'

export type CardInput = {
  title: string
  date: string
  minutes: number
  volume: number
  sets: number
  prs: { exercise: string; weight_kg: number }[]
  reward: Reward | null
}

const MAX = 32
const cut = (s: string) => (s.length > MAX ? `${s.slice(0, MAX - 1)}…` : s)
const capped = (items: string[], more: string) =>
  items.length > 3 ? [...items.slice(0, 3), `+${items.length - 3} ${more}`] : items

export function cardLines(input: CardInput): string[] {
  const { reward: r } = input
  return [
    input.title.toUpperCase(), input.date, `${input.minutes} MIN`, `${input.volume} KG`, `${input.sets} SETS`,
    ...(r ? [`+${r.xp} XP`, r.level_up ? `LEVEL ${r.level} · LEVEL UP` : `LEVEL ${r.level}`] : []),
    ...capped(input.prs.map((p) => `${p.exercise} · ${p.weight_kg} KG`), 'MORE PRS'),
    ...capped((r?.rank_ups ?? []).map((u) => `${muscleLabel(u.muscle)} ${u.tier}`), 'MORE RANK-UPS'),
  ].map(cut)
}

const SIZE = 1080
const HEAD = 'Georgia, "Times New Roman", serif'
const BODY = '"Segoe UI", system-ui, sans-serif'

// Same-origin guardian art keeps the canvas exportable; a missing image just leaves it out.
async function guardian(): Promise<HTMLImageElement | null> {
  const img = new Image()
  img.src = '/guardian/guardian.webp'
  try { await img.decode(); return img } catch { return null }
}

export async function drawCard(lines: string[]): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')

  const bg = ctx.createLinearGradient(0, 0, 0, SIZE)
  bg.addColorStop(0, '#061121')
  bg.addColorStop(1, '#02050b')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, SIZE, SIZE)

  const art = await guardian()
  if (art) {
    const h = 760, w = (art.naturalWidth / art.naturalHeight) * h
    ctx.globalAlpha = 0.5
    ctx.drawImage(art, SIZE - w - 40, 220, w, h)
    ctx.globalAlpha = 1
  }

  ctx.strokeStyle = '#96dfff'
  ctx.lineWidth = 3
  ctx.shadowColor = '#96dfff'
  ctx.shadowBlur = 24
  ctx.strokeRect(40, 40, SIZE - 80, SIZE - 80)
  ctx.lineWidth = 1
  ctx.strokeRect(58, 58, SIZE - 116, SIZE - 116)

  ctx.fillStyle = '#96dfff'
  ctx.textBaseline = 'top'
  ctx.shadowBlur = 12
  ctx.font = `400 40px ${HEAD}`
  ctx.fillText('✧ GRIMRANK', 96, 92)

  ctx.shadowBlur = 8
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 1 ? '#a9c6d6' : /^\+\d+ XP$/.test(line) ? '#ffda86' : '#f2faff'
    ctx.font = i === 0 ? `700 64px ${HEAD}` : `600 40px ${BODY}`
    ctx.fillText(line, 96, i === 0 ? 180 : 220 + i * 48, SIZE - 192)
  })

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the card image'))), 'image/png'))
}
