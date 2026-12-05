const hour = 60 * 60 * 1000

/**
 * Looks for a new version when the app comes back to the front, and every hour. An installed
 * app can stay open for days, and the browser otherwise only looks when a page is loaded
 */
export function watchForUpdates(registration: ServiceWorkerRegistration) {
  function check() {
    // Fails without a connection, and the next check will do
    registration.update().catch(() => {})
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check()
  })
  window.setInterval(check, hour)
}
