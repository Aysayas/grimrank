import { supabase } from '../supabase.ts'
import { AuthForm } from './AuthForm.tsx'

export function SignUp() {
  return (
    <AuthForm
      title="Sign up"
      submit="Sign up"
      fields={[
        { label: 'Email', name: 'email', type: 'email', autoComplete: 'email' },
        { label: 'Password', name: 'password', type: 'password', autoComplete: 'new-password' },
      ]}
      onSubmit={async ({ email, password }) => (await supabase.auth.signUp({ email, password })).error?.message ?? null}
    >
      <p><a href="/sign-in">Have an account? Sign in</a></p>
      <p><a href="/privacy">Privacy</a></p>
    </AuthForm>
  )
}
