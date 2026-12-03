export interface Env { SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEY: string }

export async function pingKeepAlive(_env: Env): Promise<void> {
  throw new Error('not implemented')
}

export default {
  async scheduled(_controller: unknown, env: Env, _ctx: unknown): Promise<void> {
    await pingKeepAlive(env)
  },
}
