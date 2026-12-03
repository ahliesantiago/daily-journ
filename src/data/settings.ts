import { getSupabase } from './supabase'

export interface Settings {
  defaultDurationMinutes: number
}

/** What the database uses until the user changes it */
export const fallbackDuration = 30

/** Settings are saved once something is changed. Until then, these apply */
export async function getSettings(): Promise<Settings> {
  const { data, error } = await getSupabase()
    .from('settings')
    .select('default_duration_minutes')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return { defaultDurationMinutes: data?.default_duration_minutes ?? fallbackDuration }
}

export async function saveDefaultDuration(minutes: number) {
  const { error } = await getSupabase()
    .from('settings')
    .upsert({ default_duration_minutes: minutes }, { onConflict: 'user_id' })
  if (error) throw new Error(error.message)
}
