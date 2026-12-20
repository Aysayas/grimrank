import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { muscleLabel } from './progress.ts'
import { tierColor, tierFill } from './tiers.ts'

// Shared pieces of the holo screens (landscape, ten-cell rank meter, bottom tabs). Styles: .holo in index.css.
export type MeterRank = { muscle: string; tier: string | null; credited: number }

// Ten slanted cells; lit cells are whole steps toward the next tier.
export function Meter({ rank, testid, children }: { rank: MeterRank; testid?: string; children?: ReactNode }) {
  const color = tierColor(rank.tier) ?? '#5b6b80'
  const cells = Math.floor(tierFill(rank.tier, rank.credited) * 10)
  return (
    <div className="meter" style={{ '--tone': color } as CSSProperties} data-testid={testid}>
      <span>{muscleLabel(rank.muscle)}</span>{' '}
      <strong>{rank.tier ?? '—'}</strong>
      {children && <>{' '}<small>{children}</small></>}
      <div className="track" role="meter" aria-label={`${muscleLabel(rank.muscle)} toward next rank`}
        aria-valuemin={0} aria-valuemax={10} aria-valuenow={cells}>
        <i style={{ '--fill': `${cells * 10}%` } as CSSProperties} />
      </div>
    </div>
  )
}

// The landscape drifts with scroll; still under reduced motion.
export function Sky({ scene = 0 }: { scene?: 0 | 1 | 2 | 3 }) {
  useEffect(() => {
    const sky = document.querySelector<HTMLElement>('.sky')
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const pan = () => {
      const h = document.documentElement.scrollHeight - innerHeight
      if (sky) sky.style.backgroundPositionY = `${h > 0 && !still.matches ? 18 + 78 * Math.min(1, scrollY / h) : 42}%`
    }
    pan()
    addEventListener('scroll', pan, { passive: true })
    addEventListener('resize', pan)
    return () => { removeEventListener('scroll', pan); removeEventListener('resize', pan) }
  }, [])
  return <div className="sky" aria-hidden="true" style={{ backgroundImage: `url(/ui/scene-${scene}.webp)` }} />
}

const NAV = [['/status', 'Status'], ['/routines', 'Train'], ['/food', 'Food'], ['/feed', 'Social'], ['/profile', 'Profile']]

export function Tabs({ current }: { current: string }) {
  return (
    <nav className="tabs" aria-label="Main">
      {NAV.map(([href, label]) => <a key={label} href={href} aria-current={href === current ? 'page' : undefined}>{label}</a>)}
    </nav>
  )
}

// One holo screen: landscape, title bar, content, bottom tabs.
export function Page({ title, scene, tab, className = '', testid, children }: {
  title: string; scene: 0 | 1 | 2 | 3; tab?: string; className?: string; testid?: string; children: ReactNode
}) {
  return (
    <div className={`holo ${className}`}>
      <Sky scene={scene} />
      <header className="holo-top"><h1>{title}</h1><span>✧ Grimrank</span></header>
      <main data-testid={testid}>{children}</main>
      {tab && <Tabs current={tab} />}
    </div>
  )
}
