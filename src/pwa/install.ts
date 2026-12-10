import { useSyncExternalStore } from 'react'

/** The browser's offer to install the app. Not in TypeScript's own types */
type InstallOffer = Event & { prompt: () => Promise<unknown> }

/**
 * How the app can be installed here: already running as an app, through the browser's own
 * window, through Safari's Share menu, or only by finding it in the browser's menu
 */
export type InstallState = 'installed' | 'offered' | 'ios' | 'manual'

let offer: InstallOffer | null = null
let installed = false
const listeners = new Set<() => void>()

function changed() {
  listeners.forEach((listener) => listener())
}

/** Call once at startup: the browser may make its offer before Settings is ever opened */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    offer = event as InstallOffer
    changed()
  })
  window.addEventListener('appinstalled', () => {
    offer = null
    installed = true
    changed()
  })
}

export function isStandalone() {
  const safari = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return safari || window.matchMedia?.('(display-mode: standalone)').matches === true
}

export function isIos() {
  // iPads describe themselves as Macs, but Macs have no touch screen
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  )
}

function read(): InstallState {
  if (installed || isStandalone()) return 'installed'
  if (offer) return 'offered'
  return isIos() ? 'ios' : 'manual'
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function useInstallState() {
  return useSyncExternalStore(subscribe, read)
}

/** Opens the browser's install window. Each offer can be used once */
export async function install() {
  const current = offer
  if (!current) return
  offer = null
  await current.prompt()
  changed()
}
