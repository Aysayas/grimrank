import { existsSync, readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'

const pub = (path: string) => new URL(`./public/${path.replace(/^\//, '')}`, import.meta.url)

type Handler = (event: unknown) => void

// Runs web/public/sw.js against a stubbed service worker global and returns its listeners.
function loadServiceWorker(windows: unknown[]) {
  const handlers: Record<string, Handler> = {}
  const clients = { matchAll: vi.fn(async () => windows), openWindow: vi.fn(async () => null) }
  const self = {
    addEventListener: (type: string, fn: Handler) => { handlers[type] = fn },
    registration: { showNotification: vi.fn(async () => undefined) },
    clients,
    location: { origin: 'https://grimrank.example' },
  }
  new Function('self', 'clients', readFileSync(pub('sw.js'), 'utf8'))(self, clients)
  return { handlers, self, clients }
}

// An ExtendableEvent stand-in that collects the promises passed to waitUntil.
function event<T extends object>(extra: T) {
  const waits: Promise<unknown>[] = []
  return { ev: { ...extra, waitUntil: (p: Promise<unknown>) => { waits.push(p) } }, done: () => Promise.all(waits) }
}

test('service worker shows the reminder and opens routines, and the manifest is installable', async () => {
  const { handlers, self, clients } = loadServiceWorker([])
  expect(Object.keys(handlers).sort()).toEqual(expect.arrayContaining(['notificationclick', 'push']))

  const push = event({ data: null })
  handlers.push(push.ev)
  await push.done()
  expect(self.registration.showNotification).toHaveBeenCalledTimes(1)
  const [title, options] = self.registration.showNotification.mock.calls[0] as unknown as [string, { body: string; tag: string }]
  expect(title).toBe('Grimrank')
  expect(options).toMatchObject({ body: 'Time to train. The orc is waiting.', tag: 'workout-reminder' })

  const notification = { close: vi.fn(), tag: 'workout-reminder' }
  const click = event({ notification })
  handlers.notificationclick(click.ev)
  await click.done()
  expect(notification.close).toHaveBeenCalled()
  expect(clients.openWindow).toHaveBeenCalledWith('/routines')

  const manifest = JSON.parse(readFileSync(pub('manifest.webmanifest'), 'utf8')) as { name: string; start_url: string; display: string; icons?: { src: string }[] }
  expect(manifest).toMatchObject({ name: 'Grimrank', start_url: '/status', display: 'standalone' })
  expect(manifest.icons?.length).toBeGreaterThan(0)
  expect(manifest.icons!.some((i) => existsSync(pub(i.src)))).toBe(true)
})
