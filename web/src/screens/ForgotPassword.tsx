import { useState } from 'react'
import { supabase } from '../supabase.ts'
import { AuthForm } from './AuthForm.tsx'

export function ForgotPassword() {
  const [sent, setSent] = useState(false)
  if (sent) return <main className="frame"><h1>Check your email</h1><p>A reset link is on its way.</p><a href="/sign-in">Back to sign in</a></main>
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
      <p><a href="/sign-in">Back to sign in</a></p>
    </AuthForm>
  )
}
