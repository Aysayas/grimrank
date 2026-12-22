import { AuthShell } from './AuthForm.tsx'

export function Landing() {
  return (
    <AuthShell title="Strength, one quest at a time." hero={<img className="guardian" src="/guardian/landing.webp" alt="" width={1122} height={1402} />}>
      <p>Log your lifts, rank every muscle and watch your orc grow stronger with each workout.</p>
      <a className="primary" href="/sign-up">Sign up</a>
      <div className="links"><a href="/sign-in">Sign in</a></div>
    </AuthShell>
  )
}
