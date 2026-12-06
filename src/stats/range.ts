import { addDays, addMonths, monthTitle, parseDay, startOfWeek, toDay } from '@/calendar/dates'
import type { WeekStart } from '@/data/settings'

export type Preset = 'week' | 'month' | 'year' | 'all'

export const presets: { value: Preset; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All time' },
]

export interface Range {
  first: string
  last: string
  title: string
}

const shortDay = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** The days a preset covers around a day. All time runs from the earliest block to today */
export function rangeFor(
  preset: Preset,
  anchor: string,
  weekStartsOn: WeekStart,
  today: string,
  earliest: string | null,
): Range {
  if (preset === 'week') {
    const first = startOfWeek(anchor, weekStartsOn)
    const last = addDays(first, 6)
    return {
      first,
      last,
      title: `${shortDay(first)} – ${shortDay(last)}, ${last.slice(0, 4)}`,
    }
  }
  if (preset === 'month') {
    const first = `${anchor.slice(0, 7)}-01`
    return { first, last: addDays(addMonths(first, 1), -1), title: monthTitle(anchor) }
  }
  if (preset === 'year') {
    const year = anchor.slice(0, 4)
    return { first: `${year}-01-01`, last: `${year}-12-31`, title: year }
  }
  return { first: earliest ?? addDays(today, -365), last: today, title: 'All time' }
}

/** The day to anchor the range a step earlier or later. All time doesn't move */
export function shiftAnchor(preset: Preset, anchor: string, by: number) {
  if (preset === 'week') return addDays(anchor, 7 * by)
  if (preset === 'month') return addMonths(anchor, by)
  if (preset === 'year') return addMonths(anchor, 12 * by)
  return anchor
}

export const isCurrent = (range: Range, today: string) =>
  range.first <= today && today <= range.last

export const dayOfDate = toDay
