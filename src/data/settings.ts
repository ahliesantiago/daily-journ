import { defaultDisplays, type Display } from '@/blocks/statusStyles'
import type { ThemeColor } from '@/theme/theme'
import { getSupabase } from './supabase'

export type WeekStart = 'monday' | 'sunday'
/** Lists of ids, in the order the user wants groups of blocks shown */
export interface GroupOrder {
  type?: string[]
  category?: string[]
}

/** One metric at a time, or all of their icons */
export type MetricsView = 'carousel' | 'grid'

export interface Settings {
  defaultDurationMinutes: number
  themeColor: ThemeColor
  completedDisplay: Display
  skippedDisplay: Display
  cancelledDisplay: Display
  /** Whether the Daily view starts with sub-blocks tucked into their parent */
  subblocksCollapsed: boolean
  weekStartsOn: WeekStart
  /** How the Dashboard's metrics panel starts out */
  metricsView: MetricsView
  /** The order groups of blocks are shown in */
  groupOrder: GroupOrder
  /** Priorities the matrix counts as important. Null: the first two, by their order */
  matrixImportant: string[] | null
  /** The matrix counts a block dated within this many days, or earlier, as urgent */
  matrixUrgentDays: number
  /** The category new blocks start in. It can't be deleted while it is the default */
  defaultCategoryId: string | null
  /** How many minutes before a timed block starts its reminder comes */
  reminderMinutes: number
  /** How long a snoozed reminder waits */
  snoozeMinutes: number
  /** Categories whose blocks the calendar leaves out */
  hiddenCategoryIds: string[]
}

/** What applies until a setting is changed. The database uses the same values */
export const defaultSettings: Settings = {
  defaultDurationMinutes: 30,
  themeColor: 'blue',
  completedDisplay: defaultDisplays.completed,
  skippedDisplay: defaultDisplays.skipped,
  cancelledDisplay: defaultDisplays.cancelled,
  subblocksCollapsed: true,
  weekStartsOn: 'monday',
  metricsView: 'carousel',
  groupOrder: {},
  matrixImportant: null,
  matrixUrgentDays: 2,
  defaultCategoryId: null,
  reminderMinutes: 10,
  snoozeMinutes: 10,
  hiddenCategoryIds: [],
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
    subblocksCollapsed: data.subblocks_collapsed,
    weekStartsOn: data.week_starts_on as WeekStart,
    metricsView: (data.metrics_view as MetricsView) ?? defaultSettings.metricsView,
    groupOrder: (data.group_order as GroupOrder | null) ?? {},
    matrixImportant: data.matrix_important_priorities ?? null,
    matrixUrgentDays: data.matrix_urgent_days ?? defaultSettings.matrixUrgentDays,
    defaultCategoryId: data.default_category_id ?? null,
    reminderMinutes: data.reminder_minutes ?? defaultSettings.reminderMinutes,
    snoozeMinutes: data.snooze_minutes ?? defaultSettings.snoozeMinutes,
    hiddenCategoryIds: data.hidden_category_ids ?? [],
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
    subblocks_collapsed: changes.subblocksCollapsed,
    week_starts_on: changes.weekStartsOn,
    metrics_view: changes.metricsView,
    group_order: changes.groupOrder,
    matrix_important_priorities: changes.matrixImportant,
    matrix_urgent_days: changes.matrixUrgentDays,
    default_category_id: changes.defaultCategoryId,
    reminder_minutes: changes.reminderMinutes,
    snooze_minutes: changes.snoozeMinutes,
    hidden_category_ids: changes.hiddenCategoryIds,
  }
  // Leaves out what wasn't given, so those keep their saved value
  const defined = Object.fromEntries(
    Object.entries(columns).filter(([, value]) => value !== undefined),
  )

  const { error } = await getSupabase().from('settings').upsert(defined, { onConflict: 'user_id' })
  if (error) throw new Error(error.message)
}
