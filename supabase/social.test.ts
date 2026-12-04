import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const repo = fileURLToPath(new URL('..', import.meta.url))

// Reads the running local stack's URL and anon key at test time; nothing is written to disk.
function localEnv(): Record<string, string> {
  let out = ''
  try { out = execSync('npx supabase status -o env', { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }) } catch { /* stack not running: asserted below */ }
  return Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
}

// Returns psql output, or the error text so a missing table fails on the assertion, not a throw.
function psql(sql: string) {
  try {
    return execSync(`docker exec supabase_db_grimrank psql -U postgres -tAc "${sql}"`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch (e) {
    return `error: ${(e as { stderr?: string }).stderr ?? String(e)}`
  }
}

const env = localEnv()
const rest = `${env.API_URL}/rest/v1`
type Headers = Record<string, string>
type User = { h: Headers; id: string; username: string; name: string }
const anon: Headers = { apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, 'Content-Type': 'application/json' }

// A fresh valid username: `u_` + 12 hex characters.
const newUsername = () => `u_${randomUUID().replace(/-/g, '').slice(0, 12)}`

async function signUp(tag: string): Promise<User> {
  expect(env.API_URL, 'local stack running (npx supabase start)').toBeTruthy()
  const r = await fetch(`${env.API_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: env.ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${tag}-${Date.now()}-${randomUUID().slice(0, 8)}@example.com`, password: 'local-test-Pa55word!' }),
  })
  expect(r.status).toBe(200)
  const body = (await r.json()) as { access_token?: string; user?: { id: string } }
  expect(body.access_token).toBeTruthy()
  return { h: { apikey: env.ANON_KEY, Authorization: `Bearer ${body.access_token}`, 'Content-Type': 'application/json' }, id: body.user!.id, username: newUsername(), name: `Lifter ${tag}` }
}

async function insertProfile(h: Headers, row: object): Promise<number> {
  return (await fetch(`${rest}/profile`, { method: 'POST', headers: h, body: JSON.stringify(row) })).status
}

// A signed-up user with a saved profile of the given visibility.
async function lifter(tag: string, visibility: string): Promise<User> {
  const u = await signUp(tag)
  expect(await insertProfile(u.h, { username: u.username, display_name: u.name, visibility }), `${tag} profile`).toBe(201)
  return u
}

async function rpc(h: Headers, fn: string, args: object = {}) {
  const r = await fetch(`${rest}/rpc/${fn}`, { method: 'POST', headers: h, body: JSON.stringify(args) })
  const text = await r.text()
  return { status: r.status, body: text ? JSON.parse(text) : null }
}

const sendRequest = (from: User, toUsername: string) => rpc(from.h, 'send_friend_request', { p_username: toUsername })
const view = (who: User, username: string) => rpc(who.h, 'profile_view', { p_username: username })

async function accept(addressee: User, requester: User): Promise<number> {
  const r = await fetch(`${rest}/friendship?requester=eq.${requester.id}&addressee=eq.${addressee.id}`, { method: 'PATCH', headers: addressee.h, body: JSON.stringify({ status: 'accepted' }) })
  return r.status
}

async function friendshipRows(u: User) {
  const r = await fetch(`${rest}/friendship?select=requester,addressee,status`, { headers: u.h })
  expect(r.status).toBe(200)
  return r.json()
}

const pairStatus = (a: User, b: User) =>
  psql(`select coalesce(string_agg(status, ','), 'none') from public.friendship where (requester = '${a.id}' and addressee = '${b.id}') or (requester = '${b.id}' and addressee = '${a.id}')`)

test('profiles have unique valid usernames and are private to their owner', async () => {
  const a = await signUp('profile-owner')
  expect(await insertProfile(a.h, { username: a.username, display_name: 'Alpha Lifter', visibility: 'public' })).toBe(201)
  const read = await fetch(`${rest}/profile?select=id,username,display_name,visibility`, { headers: a.h })
  expect(read.status).toBe(200)
  expect(await read.json()).toEqual([{ id: a.id, username: a.username, display_name: 'Alpha Lifter', visibility: 'public' }])

  // b has no profile, so each refused insert is refused by its own rule, not by b already having a row.
  const b = await signUp('profile-stranger')
  const bad: [string, object][] = [
    ['same username as a', { username: a.username, display_name: 'Copycat' }],
    ['username ab', { username: 'ab', display_name: 'Short' }],
    ['username Bad Name', { username: 'Bad Name', display_name: 'Spaced' }],
    ['username UPPER', { username: 'UPPER', display_name: 'Loud' }],
    ['blank display name', { username: b.username, display_name: '   ' }],
    ['visibility everyone', { username: b.username, display_name: 'Open', visibility: 'everyone' }],
  ]
  for (const [why, row] of bad) expect(await insertProfile(b.h, row), why).toBeGreaterThanOrEqual(400)
  expect(psql(`select count(*) from public.profile where id = '${b.id}'`), 'no profile saved for b').toBe('0')

  const theirs = await fetch(`${rest}/profile?select=username`, { headers: b.h })
  expect(theirs.status).toBe(200)
  expect(await theirs.json(), "b's direct select sees none of a's rows").toEqual([])
  await fetch(`${rest}/profile?id=eq.${a.id}`, { method: 'PATCH', headers: b.h, body: JSON.stringify({ display_name: 'hacked', visibility: 'private' }) })
  expect(psql(`select display_name || ':' || visibility from public.profile where id = '${a.id}'`), "b's update changed nothing").toBe('Alpha Lifter:public')

  expect((await fetch(`${rest}/profile?select=username`, { headers: anon })).status, 'anon select refused').toBeGreaterThanOrEqual(400)
  expect(await insertProfile(anon, { id: b.id, username: newUsername(), display_name: 'Anon' }), 'anon insert refused').toBeGreaterThanOrEqual(400)
}, 60_000)

test('profile view shows details by visibility and friendship', async () => {
  const pub = await lifter('view-public', 'public')
  const fr = await lifter('view-friends', 'friends')
  const pr = await lifter('view-private', 'private')
  const friend = await lifter('view-friend', 'public')
  const stranger = await lifter('view-stranger', 'public')
  const pending = await lifter('view-pending', 'public')

  expect((await sendRequest(friend, fr.username)).status, 'friend -> fr').toBeLessThan(300)
  expect(await accept(fr, friend)).toBeLessThan(300)
  expect((await sendRequest(friend, pr.username)).status, 'friend -> pr').toBeLessThan(300)
  expect(await accept(pr, friend)).toBeLessThan(300)
  expect((await sendRequest(pending, fr.username)).status, 'pending -> fr').toBeLessThan(300)

  const pubView = await view(stranger, pub.username)
  expect(pubView.status).toBe(200)
  expect(pubView.body, 'public profile to a stranger').toEqual({ username: pub.username, visibility: 'public', display_name: pub.name, friend_count: 0, friendship: 'none' })

  expect((await view(friend, fr.username)).body, 'friends-only profile to an accepted friend')
    .toEqual({ username: fr.username, visibility: 'friends', display_name: fr.name, friend_count: 1, friendship: 'friends' })
  expect((await view(stranger, fr.username)).body, 'friends-only profile to a stranger')
    .toEqual({ username: fr.username, visibility: 'friends', display_name: null, friend_count: null, friendship: 'none' })
  expect((await view(pending, fr.username)).body, 'friends-only profile to a pending requester')
    .toEqual({ username: fr.username, visibility: 'friends', display_name: null, friend_count: null, friendship: 'outgoing' })
  expect((await view(fr, pending.username)).body, 'the addressee sees the pending request as incoming')
    .toEqual({ username: pending.username, visibility: 'public', display_name: pending.name, friend_count: 0, friendship: 'incoming' })
  expect((await view(fr, fr.username)).body, 'friends-only profile to its owner')
    .toEqual({ username: fr.username, visibility: 'friends', display_name: fr.name, friend_count: 1, friendship: 'self' })

  expect((await view(friend, pr.username)).body, 'private profile to an accepted friend')
    .toEqual({ username: pr.username, visibility: 'private', display_name: null, friend_count: null, friendship: 'friends' })
  expect((await view(stranger, pr.username)).body, 'private profile to a stranger')
    .toEqual({ username: pr.username, visibility: 'private', display_name: null, friend_count: null, friendship: 'none' })
  expect((await view(pr, pr.username)).body, 'private profile to its owner')
    .toEqual({ username: pr.username, visibility: 'private', display_name: pr.name, friend_count: 1, friendship: 'self' })

  const unknown = await view(stranger, newUsername())
  expect(unknown.status).toBe(200)
  expect(unknown.body, 'unknown username').toBeNull()

  expect((await rpc(anon, 'profile_view', { p_username: pub.username })).status, 'anon profile_view refused').toBeGreaterThanOrEqual(400)
}, 90_000)

test('friend requests are pending until the addressee accepts and either side can remove them', async () => {
  const a = await lifter('friend-a', 'public')
  const b = await lifter('friend-b', 'public')
  const c = await lifter('friend-c', 'public')

  expect((await sendRequest(a, b.username)).status, 'a -> b').toBeLessThan(300)
  expect((await rpc(a.h, 'my_friends')).body, 'a sees the outgoing request')
    .toEqual([{ username: b.username, display_name: b.name, status: 'pending', direction: 'outgoing' }])
  expect((await rpc(b.h, 'my_friends')).body, 'b sees the incoming request')
    .toEqual([{ username: a.username, display_name: a.name, status: 'pending', direction: 'incoming' }])
  expect(await friendshipRows(a), 'a selects the row').toEqual([{ requester: a.id, addressee: b.id, status: 'pending' }])
  expect(await friendshipRows(b), 'b selects the row').toEqual([{ requester: a.id, addressee: b.id, status: 'pending' }])
  expect(await friendshipRows(c), 'c sees no friendship rows').toEqual([])
  expect((await rpc(c.h, 'my_friends')).body, 'c has no friends').toEqual([])

  await fetch(`${rest}/friendship?requester=eq.${a.id}&addressee=eq.${b.id}`, { method: 'PATCH', headers: a.h, body: JSON.stringify({ status: 'accepted' }) })
  expect(pairStatus(a, b), "a's own accept changed nothing").toBe('pending')

  expect(await accept(b, a)).toBeLessThan(300)
  expect(pairStatus(a, b), 'b accepted').toBe('accepted')
  expect((await rpc(a.h, 'my_friends')).body).toEqual([{ username: b.username, display_name: b.name, status: 'accepted', direction: 'outgoing' }])
  expect((await rpc(b.h, 'my_friends')).body).toEqual([{ username: a.username, display_name: a.name, status: 'accepted', direction: 'incoming' }])

  expect((await sendRequest(a, a.username)).status, 'request to oneself').toBeGreaterThanOrEqual(400)
  expect((await sendRequest(a, newUsername())).status, 'request to an unknown username').toBeGreaterThanOrEqual(400)
  expect((await sendRequest(b, a.username)).status, 'request from b back to a').toBeGreaterThanOrEqual(400)
  expect((await sendRequest(a, b.username)).status, 'second a -> b request').toBeGreaterThanOrEqual(400)
  expect(pairStatus(a, b), 'still one accepted row').toBe('accepted')

  expect((await fetch(`${rest}/friendship?requester=eq.${a.id}&addressee=eq.${b.id}`, { method: 'DELETE', headers: a.h })).status).toBeLessThan(300)
  expect(await friendshipRows(a), 'a no longer sees the row').toEqual([])
  expect(await friendshipRows(b), 'b no longer sees the row').toEqual([])
  expect(pairStatus(a, b), 'row deleted').toBe('none')
}, 90_000)
