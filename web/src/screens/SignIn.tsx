import { supabase } from '../supabase.ts'
import { AuthForm } from './AuthForm.tsx'

export function SignIn() {
  return (
    <AuthForm
      title="Sign in"
      submit="Sign in"
      fields={[
        { label: 'Email', name: 'email', type: 'email', autoComplete: 'email' },
        { label: 'Password', name: 'password', type: 'password', autoComplete: 'current-password' },
      ]}
      onSubmit={async ({ email, password }) => (await supabase.auth.signInWithPassword({ email, password })).error?.message ?? null}
    >
      <p><a href="/forgot-password">Forgot password</a></p>
      <p><a href="/sign-up">New here? Sign up</a></p>
      <p><a href="/privacy">Privacy</a></p>
    </AuthForm>
  )
}
