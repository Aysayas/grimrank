import type { Reward } from './progress.ts'

export type CardInput = {
  title: string
  date: string
  minutes: number
  volume: number
  sets: number
  prs: { exercise: string; weight_kg: number }[]
  reward: Reward | null
}

// Stub: returns no lines until implemented.
export function cardLines(_input: CardInput): string[] {
  return []
}

export function drawCard(_lines: string[]): Promise<Blob> {
  return Promise.reject(new Error('not implemented'))
}
