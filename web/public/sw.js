// Grimrank service worker: workout reminders. Pushes carry no payload, so the notification text is fixed here.
self.addEventListener('push', (event) => {
  event.waitUntil(self.registration.showNotification('Grimrank', {
    body: 'Time to train. The orc is waiting.',
    icon: '/orc/front_base.webp',
    tag: 'workout-reminder',
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const open = windows.find((w) => 'focus' in w)
    return open ? open.focus() : self.clients.openWindow('/routines')
  }))
})
