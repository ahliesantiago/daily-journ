// Loaded into the service worker. Shows notifications sent to this device, and opens the app
// where a notification points when it's tapped

self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    message = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Daily Journ', {
      body: message.body || '',
      icon: '/icon-192.png',
      tag: message.tag,
      data: { url: message.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = (event.notification.data && event.notification.data.url) || '/'
  const url = new URL(path, self.location.origin)
  // Only places within the app
  if (url.origin !== self.location.origin) return

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((client) => new URL(client.url).origin === url.origin)
      if (open) {
        await open.focus()
        // The app moves there itself, without reloading
        open.postMessage({ type: 'open', path: url.pathname + url.search + url.hash })
        return
      }
      await self.clients.openWindow(url.href)
    })(),
  )
})
