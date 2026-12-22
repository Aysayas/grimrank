import { useState } from 'react'
import { supabase } from '../supabase.ts'
import { AuthForm, AuthShell } from './AuthForm.tsx'

export function ForgotPassword() {
  const [sent, setSent] = useState(false)
  if (sent) return (
    <AuthShell title="Check your email">
      <p>A reset link is on its way.</p>
      <a className="primary" href="/sign-in">Back to sign in</a>
    </AuthShell>
  )
  return (
    <AuthForm
      title="Forgot password"
      submit="Send reset email"
      fields={[{ label: 'Email', name: 'email', type: 'email', autoComplete: 'email' }]}
      onSubmit={async ({ email }) => {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
        if (!error) setSent(true)
        return error?.message ?? null
      }}
    >
      <a href="/sign-in">Back to sign in</a>
    </AuthForm>
  )
}
