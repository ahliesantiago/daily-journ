// Sends the notifications that are due. The scheduled job calls it each minute with the
// shared secret. The app calls it too, signed in, to send the user's own due ones at once
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.0/cors'
import webpush from 'npm:web-push@3.6.7'

/** Supabase provides either a set of named keys or the older single key */
function apiKey(setName: string, olderName: string) {
  const set = Deno.env.get(setName)
  return (set && JSON.parse(set).default) || Deno.env.get(olderName)!
}

const url = Deno.env.get('SUPABASE_URL')!
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(
  url,
  apiKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
  options,
)

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: corsHeaders })
}

/** Who the request is for: everyone's due messages, one user's, or no one */
async function caller(request: Request): Promise<{ all: true } | { userId: string } | null> {
  const secret = Deno.env.get('PUSH_CRON_SECRET')
  if (secret && request.headers.get('x-cron-secret') === secret) return { all: true }
  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '')
  if (!token) return null
  const { data } = await admin.auth.getUser(token)
  return data.user ? { userId: data.user.id } : null
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return reply(405, { error: 'Use POST' })

  const who = await caller(request)
  if (!who) return reply(401, { error: 'Not allowed' })

  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')
  const subject = Deno.env.get('VAPID_SUBJECT')
  if (!publicKey || !privateKey || !subject) {
    return reply(500, { error: 'Notifications are not set up on the server' })
  }
  webpush.setVapidDetails(subject, publicKey, privateKey)

  // Claims the due messages first, so a second run at the same moment can't send them again
  let claim = admin
    .from('push_messages')
    .update({ sent_at: new Date().toISOString() })
    .is('sent_at', null)
    .lte('send_at', new Date().toISOString())
  if ('userId' in who) claim = claim.eq('user_id', who.userId)
  const claimed = await claim.select(
    'id, user_id, device_id, title, body, url, kind, block_id, occurs_on, occurs_at, can_complete, token',
  )
  if (claimed.error) return reply(500, { error: 'Could not read the messages' })
  const messages = claimed.data
  if (!messages.length) return reply(200, { sent: 0, failed: 0, removed: 0 })

  const devices = await admin
    .from('push_devices')
    .select('id, user_id, endpoint, p256dh, auth')
    .in('user_id', [...new Set(messages.map((message) => message.user_id))])
  if (devices.error) return reply(500, { error: 'Could not read the devices' })

  let sent = 0
  let failed = 0
  const gone = new Set<string>()
  for (const message of messages) {
    const targets = devices.data.filter(
      (device) =>
        device.user_id === message.user_id &&
        (!message.device_id || device.id === message.device_id),
    )
    const reminder = message.kind === 'reminder'
    const payload = JSON.stringify({
      title: message.title,
      body: message.body,
      url: message.url,
      // A reminder that comes again takes the place of the one before
      tag: reminder
        ? [message.block_id, message.occurs_on, message.occurs_at].filter(Boolean).join(' ')
        : message.id,
      ...(reminder && {
        actions: message.can_complete ? ['complete', 'snooze'] : ['snooze'],
        token: message.token,
        actionUrl: `${url}/functions/v1/push-action`,
      }),
    })
    for (const device of targets) {
      if (gone.has(device.id)) continue
      try {
        await webpush.sendNotification(
          { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
          payload,
          // Not worth showing a day late
          { TTL: 60 * 60 * 24 },
        )
        sent++
      } catch (caught) {
        const status = (caught as { statusCode?: number }).statusCode
        // The push service no longer knows the device, such as after notifications were blocked
        if (status === 404 || status === 410) gone.add(device.id)
        else failed++
      }
    }
  }

  if (gone.size)
    await admin
      .from('push_devices')
      .delete()
      .in('id', [...gone])
  return reply(200, { sent, failed, removed: gone.size })
})
