import { useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase.ts'
import { readCache } from './outbox.ts'
import { LADDER, tierColor, tierStart } from './tiers.ts'
import { muscleLabel, type Progress } from './progress.ts'

export type GuardianKind = 'return' | 'near' | 'weekly'
export type NearRank = { muscle: string; next: string; gap: number }

// Closest muscle within 2 credited sets of its next tier (same ladder as public.tier_for); null and DX handled, unknown tiers skipped.
export function nearRank(ranks: Progress['ranks']): NearRank | null {
  let best: (NearRank & { exact: number }) | null = null
  for (const r of ranks) {
    const k = r.tier === null ? -1 : LADDER.indexOf(r.tier as (typeof LADDER)[number])
    if (r.credited <= 0 || (r.tier !== null && k < 0) || k >= LADDER.length - 1) continue
    const exact = tierStart(k + 1) - r.credited
    if (exact > 0 && exact <= 2 && (!best || exact < best.exact)) best = { muscle: r.muscle, next: LADDER[k + 1], gap: Math.ceil(exact), exact }
  }
  return best && { muscle: best.muscle, next: best.next, gap: best.gap }
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// One treatment per visit: return > near rank > weekly portrait. None while a workout is active.
export function useGuardianKind(daysSince: number | null | undefined, ranks: Progress['ranks'] | undefined, ready: boolean): GuardianKind | null {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let stale = false
    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id
      const active = uid ? (readCache<{ active: unknown }>(uid)?.active ?? null) : null
      if (!stale) setIdle(!active)
    })
    return () => { stale = true }
  }, [])
  const [kind, setKind] = useState<GuardianKind | null>(null)
  useEffect(() => {
    // decided once, when both data and the workout check have arrived
    if (kind || !idle || !ready) return
    setKind(daysSince != null && daysSince >= 3 ? 'return' : ranks && nearRank(ranks) ? 'near' : 'weekly')
  }, [kind, idle, ready, daysSince, ranks])
  return kind
}

// Wraps the existing prompt message. For the return treatment it adds a dark window with quiet eyes and a Close action.
export function GuardianFrame({ open, children }: { open: boolean; children: ReactNode }) {
  const [gone, setGone] = useState(false)
  const [closing, setClosing] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const prev = useRef<Element | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const showing = open && !gone

  useEffect(() => { if (showing) prev.current = document.activeElement }, [showing])
  useEffect(() => {
    if (!showing) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  })
  useEffect(() => () => clearTimeout(timer.current), [])

  function close() {
    if (closing) return
    const done = () => {
      setGone(true); setClosing(false)
      const back = prev.current
      // root is display: contents and cannot take focus; fall back to the figure's turn button.
      requestAnimationFrame(() => (back instanceof HTMLElement && back !== document.body && back.isConnected ? back : document.querySelector<HTMLElement>('.holo .turn'))?.focus())
    }
    if (reduced()) return done()
    setClosing(true)
    timer.current = window.setTimeout(done, 320)
  }

  if (!showing) return <div ref={root} tabIndex={-1} className="g-plain">{children}</div>
  return (
    <div ref={root} tabIndex={-1} className={`g-window${closing ? ' g-closing' : ''}`} role="group" aria-label="Guardian">
      <img className="g-gaze" src="/guardian/gaze.svg" alt="" width={160} height={40} />
      {children}
      <button type="button" className="g-close" onClick={close}>Close</button>
    </div>
  )
}

// Small static mark; shown inside the prompt so the orc is always visible there.
export const GuardianMark = () => <img className="g-mark" src="/guardian/landing.webp" alt="Orc" width={26} height={32} decoding="async" />

export function NearRankPreview({ near }: { near: NearRank }) {
  const color = tierColor(near.next) ?? '#96DFFF'
  return (
    <div className="g-near" data-testid="guardian-near">
      <img src="/guardian/landing.webp" alt="" width={48} height={60} decoding="async" />
      <p>{`${muscleLabel(near.muscle)} is ${near.gap} set${near.gap === 1 ? '' : 's'} from `}<b style={{ color }}>{near.next}</b></p>
    </div>
  )
}

export const WeeklyPortrait = () => <img className="g-weekly" src="/guardian/guardian.webp" alt="" width={108} height={86} decoding="async" />
