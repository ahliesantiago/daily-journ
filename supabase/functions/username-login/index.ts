// Signs in with a username. Supabase signs in by email, so this looks up the email on the
// server and never sends it to someone who doesn't know the password
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.0/cors'

/** Supabase provides either a set of named keys or the older single key */
function apiKey(setName: string, olderName: string) {
  const set = Deno.env.get(setName)
  return (set && JSON.parse(set).default) || Deno.env.get(olderName)!
}

const url = Deno.env.get('SUPABASE_URL')!
const options = { auth: { persistSession: false, autoRefreshToken: false } }

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: corsHeaders })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return reply(405, { error: 'Use POST' })

  const { username, password } = (await request.json().catch(() => null)) ?? {}
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return reply(400, { error: 'A username and password are required' })
  }

  const admin = createClient(
    url,
    apiKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
    options,
  )
  const profile = await admin
    .from('profiles')
    .select('user_id')
    .eq('username', username.trim().toLowerCase())
    .maybeSingle()
  if (profile.error) return reply(500, { error: 'Sign-in failed' })

  const email = profile.data
    ? (await admin.auth.admin.getUserById(profile.data.user_id)).data.user?.email
    : undefined

  const visitor = createClient(
    url,
    apiKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'),
    options,
  )
  // Unknown usernames still attempt a sign-in, so both failures look alike
  const { data, error } = await visitor.auth.signInWithPassword({
    email: email ?? 'unknown@example.invalid',
    password,
  })
  if (error?.status === 429) return reply(429, { error: 'Too many attempts' })
  if (!email || !data.session) return reply(401, { error: 'Wrong username or password' })

  return reply(200, {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  })
})
