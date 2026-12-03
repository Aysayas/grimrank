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
  async scheduled(_controller: unknown, env: Env, _ctx: unknown): Promise<void> {
    await pingKeepAlive(env)
  },
}
