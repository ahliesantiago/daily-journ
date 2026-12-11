import { unwrap } from './query'
import { getSupabase } from './supabase'

const db = () => getSupabase()

/** What the push service gives a device, and a name for it */
export interface DeviceKeys {
  endpoint: string
  p256dh: string
  auth: string
  label: string
}

export const devices = {
  /** Saves a device to send notifications to. Saving it again only updates it */
  save: async (device: DeviceKeys) =>
    unwrap(await db().from('push_devices').upsert(device, { onConflict: 'endpoint' })),
  /** Whether a device is saved */
  has: async (endpoint: string) =>
    Boolean(
      unwrap(await db().from('push_devices').select('id').eq('endpoint', endpoint).maybeSingle()),
    ),
  remove: async (endpoint: string) =>
    unwrap(await db().from('push_devices').delete().eq('endpoint', endpoint)),
  /** Whether the user has any device to send to */
  any: async () => {
    const result = await db().from('push_devices').select('id', { count: 'exact', head: true })
    unwrap(result)
    return (result.count ?? 0) > 0
  },
  /** Sends a notification to one device now */
  sendTest: async (endpoint: string) => {
    const device = unwrap(
      await db().from('push_devices').select('id').eq('endpoint', endpoint).maybeSingle(),
    )
    if (!device) throw new Error('This device isn’t saved. Turn notifications off, then on again')
    unwrap(
      await db().from('push_messages').insert({
        device_id: device.id,
        title: 'Test notification',
        body: 'Notifications work on this device.',
        url: '/settings',
      }),
    )
    // Sends it now, rather than at the next minute
    const { data, error } = await db().functions.invoke<{ sent: number; removed: number }>(
      'send-push',
    )
    if (error) throw new Error('The test couldn’t be sent. Try again later')
    if (data && data.removed > 0 && data.sent === 0) {
      throw new Error('This device stopped accepting notifications. Turn them on again')
    }
  },
}
