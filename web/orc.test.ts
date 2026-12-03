import { expect, test } from 'vitest'
import { orcPrompt } from './src/orc.ts'

test('orc prompt picks the message from days since training and streak', () => {
  expect(orcPrompt({ days_since: null, streak: 0 })).toEqual({ kind: 'first', text: 'No sets logged yet. Start a quest and wake the orc.' })
  expect(orcPrompt({ days_since: 0, streak: 1 })).toEqual({ kind: 'done', text: 'Trained today. The orc approves.' })
  expect(orcPrompt({ days_since: 1, streak: 1 })).toEqual({ kind: 'rest', text: 'Rest day earned. Back at it tomorrow.' })
  expect(orcPrompt({ days_since: 2, streak: 3 })).toEqual({ kind: 'missed', text: '2 days since your last session. Back under the bar.' })
  expect(orcPrompt({ days_since: 3, streak: 4 })).toEqual({ kind: 'streak-risk', text: 'Train today or your 4-day streak breaks.' })
  expect(orcPrompt({ days_since: 3, streak: 0 })).toEqual({ kind: 'missed', text: '3 days since your last session. Back under the bar.' })
  expect(orcPrompt({ days_since: 9, streak: 0 })).toEqual({ kind: 'missed', text: '9 days since your last session. Back under the bar.' })
})
