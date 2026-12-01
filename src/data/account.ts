import { FunctionsHttpError, type AuthError, type Session } from '@supabase/supabase-js'
import { getSupabase } from './supabase'

const wrongCredentials = 'Wrong email, username or password'
const tooManyAttempts = 'Too many attempts. Wait a few minutes and try again'

export interface Profile {
  name: string
  username: string
}

function authMessage(error: AuthError) {
  if (error.code === 'invalid_credentials') return wrongCredentials
  if (error.status === 429) return tooManyAttempts
  return error.message
}

function check(error: AuthError | null) {
  if (error) throw new Error(authMessage(error))
}

/** Links in emails return to this address. It must be allowed in the Supabase settings */
function appURL(path = '/') {
  return new URL(path, window.location.origin).toString()
}

/** Reports the current session, and every change to it. Returns a function that stops it */
export function watchSession(onChange: (session: Session | null) => void) {
  const { data } = getSupabase().auth.onAuthStateChange((_event, session) => onChange(session))
  return () => data.subscription.unsubscribe()
}

export async function isSetupComplete() {
  const { data, error } = await getSupabase().rpc('is_setup_complete')
  if (error) throw new Error(error.message)
  return data
}

export async function createAccount({
  email,
  password,
  ...profile
}: Profile & { email: string; password: string }) {
  const { data, error } = await getSupabase().auth.signUp({
    email,
    password,
    options: { data: { ...profile }, emailRedirectTo: appURL() },
  })
  check(error)
  return { needsConfirmation: !data.session }
}

/** Accepts either an email address or a username */
export async function signIn(identifier: string, password: string) {
  const supabase = getSupabase()

  if (identifier.includes('@')) {
    const { error } = await supabase.auth.signInWithPassword({ email: identifier, password })
    check(error)
    return
  }

  const { data, error } = await supabase.functions.invoke<{
    access_token: string
    refresh_token: string
  }>('username-login', { body: { username: identifier, password } })

  if (error || !data) {
    const status = error instanceof FunctionsHttpError ? error.context.status : undefined
    if (status === 401) throw new Error(wrongCredentials)
    if (status === 429) throw new Error(tooManyAttempts)
    throw new Error("Couldn't sign in with a username. Try your email address instead")
  }
  check((await supabase.auth.setSession(data)).error)
}

export async function signOut() {
  check((await getSupabase().auth.signOut({ scope: 'local' })).error)
}

export async function requestPasswordReset(email: string) {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: appURL('/reset-password'),
  })
  check(error)
}

export async function setPassword(password: string) {
  check((await getSupabase().auth.updateUser({ password })).error)
}

/** Asked before account changes */
export async function verifyPassword(email: string, password: string) {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password })
  if (error?.code === 'invalid_credentials') throw new Error('Wrong current password')
  check(error)
}

export async function changeEmail(email: string) {
  const { error } = await getSupabase().auth.updateUser({ email }, { emailRedirectTo: appURL() })
  check(error)
}

export async function getProfile(): Promise<Profile | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('name, username')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function saveProfile(profile: Profile) {
  const { error } = await getSupabase().from('profiles').upsert(profile, { onConflict: 'user_id' })
  if (error) throw new Error(error.message)
}
