import { defaultDisplays, type Display } from '@/blocks/statusStyles'
import type { ThemeColor } from '@/theme/theme'
import { getSupabase } from './supabase'

export interface Settings {
  defaultDurationMinutes: number
  themeColor: ThemeColor
  completedDisplay: Display
  skippedDisplay: Display
  cancelledDisplay: Display
}

/** What applies until a setting is changed. The database uses the same values */
export const defaultSettings: Settings = {
  defaultDurationMinutes: 30,
  themeColor: 'blue',
  completedDisplay: defaultDisplays.completed,
  skippedDisplay: defaultDisplays.skipped,
  cancelledDisplay: defaultDisplays.cancelled,
}

export const fallbackDuration = defaultSettings.defaultDurationMinutes

/** Settings are saved once something is changed. Until then, the defaults apply */
export async function getSettings(): Promise<Settings> {
  const { data, error } = await getSupabase().from('settings').select('*').maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return defaultSettings

  return {
    defaultDurationMinutes: data.default_duration_minutes,
    themeColor: data.theme_color as ThemeColor,
    completedDisplay: data.completed_display as Display,
    skippedDisplay: data.skipped_display as Display,
    cancelledDisplay: data.cancelled_display as Display,
  }
}

/** Saves only the settings given */
export async function saveSettings(changes: Partial<Settings>) {
  const columns = {
    default_duration_minutes: changes.defaultDurationMinutes,
    theme_color: changes.themeColor,
    completed_display: changes.completedDisplay,
    skipped_display: changes.skippedDisplay,
    cancelled_display: changes.cancelledDisplay,
  }
  // Leaves out what wasn't given, so those keep their saved value
  const defined = Object.fromEntries(
    Object.entries(columns).filter(([, value]) => value !== undefined),
  )

  const { error } = await getSupabase().from('settings').upsert(defined, { onConflict: 'user_id' })
  if (error) throw new Error(error.message)
}
