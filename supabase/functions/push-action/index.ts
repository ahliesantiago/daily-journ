// What a notification's buttons do: complete the block it reminds about, or snooze it.
// The notification can't sign in, so its message's single-use token stands in
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.0/cors'

/** Supabase provides either a set of named keys or the older single key */
function apiKey(setName: string, olderName: string) {
  const set = Deno.env.get(setName)
  return (set && JSON.parse(set).default) || Deno.env.get(olderName)!
}

const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  apiKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
  options,
)

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: corsHeaders })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return reply(405, { error: 'Use POST' })

  const input = await request.json().catch(() => null)
  const token = input?.token
  const action = input?.action
  if (typeof token !== 'string' || !uuid.test(token) || !['complete', 'snooze'].includes(action)) {
    return reply(400, { error: 'A token and an action are needed' })
  }

  const { data, error } = await admin.rpc('push_action', { message_token: token, action })
  if (error) return reply(500, { error: 'The action could not be saved' })
  // completed, snoozed, or gone when the token was used or is unknown
  return reply(200, { result: data })
})
