import { devices } from '@/data/devices'
import { isIos, isStandalone } from '@/pwa/install'

/** The public half of the key the server signs notifications with. Set when building the app */
export const serverKey = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? ''

/**
 * Where notifications stand on this device: not possible here, possible once the app is on
 * the Home Screen, not set up for this app, blocked in the browser, or turned off or on
 */
export type PushState = 'unsupported' | 'install' | 'unconfigured' | 'blocked' | 'off' | 'on'

function supported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** The service worker. Absent while developing, where none is registered */
async function worker() {
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) throw new Error('Notifications work in the installed or published app only')
  return registration
}

async function subscription() {
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

export async function pushState(): Promise<PushState> {
  // iPhones and iPads offer notifications only to apps on the Home Screen
  if (isIos() && !isStandalone()) return 'install'
  if (!supported()) return 'unsupported'
  if (!serverKey) return 'unconfigured'
  if (Notification.permission === 'denied') return 'blocked'
  const current = await subscription()
  return current && (await devices.has(current.endpoint)) ? 'on' : 'off'
}

/** The key as the push service wants it */
function keyBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0))
}

/** A short name for this device, such as "Chrome on Android" */
export function deviceLabel(agent = navigator.userAgent) {
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /Firefox\//.test(agent)
      ? 'Firefox'
      : /Chrome\//.test(agent)
        ? 'Chrome'
        : /Safari\//.test(agent)
          ? 'Safari'
          : 'Browser'
  const system = /iPhone/.test(agent)
    ? 'iPhone'
    : /iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
      ? 'iPad'
      : /Android/.test(agent)
        ? 'Android'
        : /Macintosh/.test(agent)
          ? 'Mac'
          : /Windows/.test(agent)
            ? 'Windows'
            : /Linux/.test(agent)
              ? 'Linux'
              : 'this device'
  return `${browser} on ${system}`
}

/** Asks to show notifications, and saves this device to send them to */
export async function turnOn() {
  const permission = await Notification.requestPermission()
  if (permission === 'denied') {
    throw new Error(
      'Notifications are blocked. Allow them in the browser’s settings, then try again',
    )
  }
  if (permission !== 'granted') throw new Error('Notifications weren’t allowed')

  const registration = await worker()
  const current =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(serverKey),
    }))
  const { keys } = current.toJSON()
  if (!keys?.p256dh || !keys.auth) throw new Error('This browser didn’t give the keys needed')
  await devices.save({
    endpoint: current.endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    label: deviceLabel(),
  })
}

/** Stops notifications on this device, and forgets it */
export async function turnOff() {
  const current = await subscription()
  if (!current) return
  await devices.remove(current.endpoint)
  await current.unsubscribe()
}

export async function sendTest() {
  const current = await subscription()
  if (!current) throw new Error('Turn notifications on first')
  await devices.sendTest(current.endpoint)
}
