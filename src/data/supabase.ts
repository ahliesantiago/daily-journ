import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { countedFetch } from './activity'
import type { Database } from './database.types'

let client: SupabaseClient<Database> | undefined

export const isConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

/** The single connection to the database. All database calls go through `src/data` */
export function getSupabase() {
  if (client) return client

  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (see .env.example)')
  }

  // Every request is counted, so the progress bar shows while any is on its way
  client = createClient<Database>(url, key, { global: { fetch: countedFetch } })
  return client
}
