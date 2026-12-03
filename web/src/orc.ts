export type OrcPrompt = { kind: 'first' | 'done' | 'rest' | 'streak-risk' | 'missed'; text: string }

export function orcPrompt(_: { days_since: number | null; streak: number }): OrcPrompt {
  throw new Error('not implemented')
}
