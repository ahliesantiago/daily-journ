// Loaded into the service worker. Shows notifications sent to this device, and opens the app
// where a notification points when it's tapped. A reminder's buttons complete or snooze it

const buttons = { complete: 'Complete', snooze: 'Snooze' }

self.addEventListener('push', (event) => {
  let message
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    message = { body: event.data ? event.data.text() : '' }
  }
  const actions = (Array.isArray(message.actions) ? message.actions : [])
    .filter((action) => buttons[action])
    .map((action) => ({ action, title: buttons[action] }))
  event.waitUntil(
    self.registration.showNotification(message.title || 'Daily Journ', {
      body: message.body || '',
      icon: '/icon-192.png',
      tag: message.tag,
      actions,
      data: { url: message.url || '/', token: message.token, actionUrl: message.actionUrl },
    }),
  )
})

/** Opens the app at a path, or moves an open window there */
async function openApp(path) {
  const url = new URL(path, self.location.origin)
  // Only places within the app
  if (url.origin !== self.location.origin) return
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const open = windows.find((client) => new URL(client.url).origin === url.origin)
  if (open) {
    await open.focus()
    // The app moves there itself, without reloading
    open.postMessage({ type: 'open', path: url.pathname + url.search + url.hash })
    return
  }
  await self.clients.openWindow(url.href)
}

/** Asks the server to complete or snooze. Open windows load the change */
async function act(action, data) {
  const response = await fetch(data.actionUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: data.token, action }),
  })
  if (!response.ok) throw new Error('The action failed')
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const client of windows) client.postMessage({ type: 'changed' })
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const path = data.url || '/'

  if (buttons[event.action] && data.token && data.actionUrl) {
    // Without a connection, it opens the block instead
    event.waitUntil(act(event.action, data).catch(() => openApp(path)))
    return
  }
  event.waitUntil(openApp(path))
})
