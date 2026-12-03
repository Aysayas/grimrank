export interface ReminderEnv {
  SUPABASE_URL: string
  SUPABASE_SECRET_KEY: string
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_KEY: string
  VAPID_SUBJECT: string
}

export async function sendReminders(_env: ReminderEnv, _now: Date = new Date()): Promise<void> {
  throw new Error('not implemented')
}
