import { supabase } from '../supabase.ts'
import { AuthForm } from './AuthForm.tsx'

export function SignUp() {
  return (
    <AuthForm
      title="Sign up"
      submit="Sign up"
      fields={[
        { label: 'Email', name: 'email', type: 'email', autoComplete: 'email' },
        { label: 'Password', name: 'password', type: 'password', autoComplete: 'new-password', hint: 'At least 6 characters' },
      ]}
      onSubmit={async ({ email, password }) => (await supabase.auth.signUp({ email, password })).error?.message ?? null}
    >
      <a href="/sign-in">Sign in</a>
    </AuthForm>
  )
}
