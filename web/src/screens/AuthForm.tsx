import { useState, type FormEvent, type ReactNode } from 'react'

type Props = {
  title: string
  submit: string
  fields: { label: string; name: string; type: string; autoComplete: string }[]
  onSubmit: (values: Record<string, string>) => Promise<string | null>
  children?: ReactNode
}

// One frame for every auth screen: onSubmit resolves to an error message or null.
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
    <main className="frame">
      <h1>{title}</h1>
      <form onSubmit={handle}>
        {fields.map((f) => (
          <label key={f.name}>
            {f.label}
            <input name={f.name} type={f.type} autoComplete={f.autoComplete} required />
          </label>
        ))}
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>{submit}</button>
      </form>
      {children}
    </main>
  )
}
