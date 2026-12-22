import { useState, type FormEvent, type ReactNode } from 'react'
import { Sky } from '../holo.tsx'

type Props = {
  title: string
  submit: string
  fields: { label: string; name: string; type: string; autoComplete: string; hint?: string }[]
  onSubmit: (values: Record<string, string>) => Promise<string | null>
  children?: ReactNode
}

// The entry screens' frame: temple landscape, one glass panel, secondary links, Privacy at the foot.
// hero: landing-only art beside the panel; other auth screens stay plain.
export function AuthShell({ title, children, hero }: { title: string; children: ReactNode; hero?: ReactNode }) {
  return (
    <div className={hero ? 'holo entry has-hero' : 'holo entry'}>
      <Sky scene={3} />
      <header className="holo-top"><span>✧ Grimrank</span></header>
      <main>
        {hero}
        <section className="panel">
          <p className="label">✧ Entry</p>
          <h1>{title}</h1>
          {children}
          <p className="foot"><a href="/privacy">Privacy</a></p>
        </section>
      </main>
    </div>
  )
}

// One form for every auth screen: onSubmit resolves to an error message or null.
export function AuthForm({ title, submit, fields, onSubmit, children }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const message = await onSubmit(values)
    setBusy(false)
    setError(message)
  }

  return (
    <AuthShell title={title}>
      <form onSubmit={handle} aria-busy={busy}>
        {fields.map((f) => (
          <label key={f.name}>
            {f.label}
            <input name={f.name} type={f.type} autoComplete={f.autoComplete} required aria-describedby={f.hint && `${f.name}-hint`} />
            {f.hint && <small id={`${f.name}-hint`}>{f.hint}</small>}
          </label>
        ))}
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>{submit}</button>
      </form>
      {children && <div className="links">{children}</div>}
    </AuthShell>
  )
}
