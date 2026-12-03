export interface ReminderEnv {
  SUPABASE_URL: string
  SUPABASE_SECRET_KEY: string
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_KEY: string
  VAPID_SUBJECT: string
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const text = (s: string) => b64url(new TextEncoder().encode(s))

// VAPID (RFC 8292) ES256 JWT; the public key is the 65-byte uncompressed point, the private key the 32-byte scalar.
async function vapidAuth(env: ReminderEnv, endpoint: string, now: Date): Promise<string> {
  const pub = fromB64url(env.VAPID_PUBLIC_KEY)
  const key = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: env.VAPID_PRIVATE_KEY, x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33, 65)),
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const exp = Math.floor(now.getTime() / 1000) + 12 * 3600
  const unsigned = `${text(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${text(JSON.stringify({ aud: new URL(endpoint).origin, exp, sub: env.VAPID_SUBJECT }))}`
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned))
  return `vapid t=${unsigned}.${b64url(new Uint8Array(sig))}, k=${env.VAPID_PUBLIC_KEY}`
}

// Sends an empty push to every due subscription; gone ones (404/410) are deleted, other failures throw after the loop.
export async function sendReminders(env: ReminderEnv, now: Date = new Date()): Promise<void> {
  const rest = `${env.SUPABASE_URL}/rest/v1`
  const headers = { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, 'Content-Type': 'application/json' }
  const res = await fetch(`${rest}/rpc/due_reminders`, { method: 'POST', headers, body: JSON.stringify({ at: now.toISOString() }) })
  if (!res.ok) throw new Error(`due_reminders failed: HTTP ${res.status}, body ${(await res.text()).slice(0, 200)}`)
  const endpoints = (await res.json()) as string[]

  const failures: string[] = []
  for (const endpoint of endpoints) {
    try {
      const push = await fetch(endpoint, {
        method: 'POST',
        headers: { TTL: '86400', Urgency: 'normal', Authorization: await vapidAuth(env, endpoint, now) },
      })
      if (push.status === 404 || push.status === 410) {
        const del = await fetch(`${rest}/push_subscription?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE', headers })
        if (!del.ok) failures.push(`delete ${new URL(endpoint).origin}: HTTP ${del.status}`)
      } else if (!push.ok) failures.push(`push ${new URL(endpoint).origin}: HTTP ${push.status}`)
    } catch (e) {
      failures.push(`push ${endpoint.slice(0, 40)}: ${String(e)}`)
    }
  }
  if (failures.length) throw new Error(`reminders failed: ${failures.join('; ')}`)
}
