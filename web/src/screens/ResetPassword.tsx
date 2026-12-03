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
        return error?.message ?? null
      }}
    />
  )
}
