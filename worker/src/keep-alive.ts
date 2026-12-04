import { sendReminders, type ReminderEnv } from './reminders.ts'
import { handleFood, type FoodEnv } from './food.ts'

export interface Env { SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEY: string }

// Throws on anything but HTTP 200 with body `1`, so a broken ping shows up in the Cloudflare cron logs.
export async function pingKeepAlive(env: Env): Promise<void> {
  const key = env.SUPABASE_PUBLISHABLE_KEY
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/keep_alive`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: '{}',
  })
  const body = (await res.text()).trim()
  if (res.status !== 200 || body !== '1') throw new Error(`keep_alive ping failed: HTTP ${res.status}, body ${body.slice(0, 200)}`)
}

export default {
  // Only /api/* reaches the Worker (assets.run_worker_first); everything else is served from web/dist.
  async fetch(request: Request, env: Env & FoodEnv): Promise<Response> {
    if (new URL(request.url).pathname.startsWith('/api/food/')) return handleFood(request, env)
    return Response.json({ error: 'not found' }, { status: 404 })
  },
  // Hourly cron sends reminders (its secrets only exist in the deployed worker); any other cron pings keep-alive.
  async scheduled(controller: { cron?: string }, env: Env & Partial<ReminderEnv>, _ctx: unknown): Promise<void> {
    if (controller.cron === '0 * * * *') await sendReminders(env as ReminderEnv)
    else await pingKeepAlive(env)
  },
}
