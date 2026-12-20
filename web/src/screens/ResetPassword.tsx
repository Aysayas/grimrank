import { supabase } from '../supabase.ts'
import { navigate } from '../router.ts'
import { AuthForm } from './AuthForm.tsx'

// The reset email link signs the user in (session from the URL), then this form sets the new password.
export function ResetPassword() {
  return (
    <AuthForm
      title="Reset password"
      submit="Set new password"
      fields={[{ label: 'New password', name: 'password', type: 'password', autoComplete: 'new-password' }]}
      onSubmit={async ({ password }) => {
        const { error } = await supabase.auth.updateUser({ password })
        if (!error) navigate('/status')
        // A used or expired link leaves no session; say so instead of Supabase's raw text.
        if (error?.name === 'AuthSessionMissingError') return 'This reset link has expired. Request a new one.'
        return error?.message ?? null
      }}
    >
      <a href="/forgot-password">Request a new link</a>
    </AuthForm>
  )
}
