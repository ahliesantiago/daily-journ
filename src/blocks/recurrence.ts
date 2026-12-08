import type { Block } from '@/data/blocks'

export const units = ['hour', 'day', 'week', 'month', 'year'] as const
export type Unit = (typeof units)[number]

export const periods = ['day', 'week', 'month'] as const
export type Period = (typeof periods)[number]

/** How a habit done several times in one day counts toward a week or month */
export const countings = ['day', 'instance'] as const
export type Counting = (typeof countings)[number]

/** Monday first, using the codes of the iCalendar standard */
export const weekdays = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const
export type Weekday = (typeof weekdays)[number]

export const weekdayNames: Record<Weekday, string> = {
  MO: 'Mon',
  TU: 'Tue',
  WE: 'Wed',
  TH: 'Thu',
  FR: 'Fri',
  SA: 'Sat',
  SU: 'Sun',
}

/** A month's last day, in the iCalendar standard */
export const lastDayOfMonth = -1

const frequencyCodes: Record<Unit, string> = {
  hour: 'HOURLY',
  day: 'DAILY',
  week: 'WEEKLY',
  month: 'MONTHLY',
  year: 'YEARLY',
}

export interface Schedule {
  every: number
  unit: Unit
  weekdays: Weekday[]
  monthDay: number
}

/** Writes a schedule as an iCalendar rule, such as FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE */
export function buildRule({ every, unit, weekdays: days, monthDay }: Schedule) {
  const parts = [`FREQ=${frequencyCodes[unit]}`]
  if (every > 1) parts.push(`INTERVAL=${every}`)
  if (unit === 'week') {
    parts.push(`BYDAY=${weekdays.filter((day) => days.includes(day)).join(',')}`)
  }
  if (unit === 'month') parts.push(`BYMONTHDAY=${monthDay}`)
  return parts.join(';')
}

/** Reads a rule written by `buildRule`. Anything else gives null */
export function parseRule(rule: string | null): Partial<Schedule> | null {
  if (!rule) return null
  const parts = Object.fromEntries(rule.split(';').map((part) => part.split('=')))
  const unit = units.find((item) => frequencyCodes[item] === parts.FREQ)
  if (!unit) return null

  return {
    unit,
    every: parts.INTERVAL ? Number(parts.INTERVAL) : 1,
    weekdays: parts.BYDAY
      ? weekdays.filter((day) => (parts.BYDAY as string).split(',').includes(day))
      : undefined,
    monthDay: parts.BYMONTHDAY ? Number(parts.BYMONTHDAY) : undefined,
  }
}

export type RecurrenceKind = 'none' | 'schedule' | 'per_period' | 'general'

/** What the form holds while a block's recurrence is being set */
export interface RecurrenceDraft {
  kind: RecurrenceKind
  every: string
  unit: Unit
  /** Empty until chosen. Until then, the weekday of the start date applies */
  weekdays: Weekday[] | null
  /** Empty until chosen. Until then, the day of the start date applies */
  monthDay: number | null
  times: string
  period: Period
  countsBy: Counting
  frequencyId: string
  /** The last day it repeats, or empty */
  until: string
}

type RecurrenceColumns = Pick<
  Block,
  | 'recurrence_kind'
  | 'recurrence_rule'
  | 'times_per_period'
  | 'period'
  | 'frequency_id'
  | 'repeat_until'
> &
  Partial<Pick<Block, 'counts_by'>>

export function draftFrom(block?: RecurrenceColumns): RecurrenceDraft {
  const schedule = parseRule(block?.recurrence_rule ?? null)
  return {
    kind: (block?.recurrence_kind as RecurrenceKind | undefined) ?? 'none',
    every: String(schedule?.every ?? 1),
    unit: schedule?.unit ?? 'day',
    weekdays: schedule?.weekdays ?? null,
    monthDay: schedule?.monthDay ?? null,
    times: String(block?.times_per_period ?? 1),
    period: (block?.period as Period | undefined) ?? 'day',
    countsBy: (block?.counts_by as Counting | undefined) ?? 'day',
    frequencyId: block?.frequency_id ?? '',
    until: block?.repeat_until ?? '',
  }
}

/** Reads a YYYY-MM-DD date as a day. Empty gives today */
function dayOf(date: string) {
  if (!date) return new Date()
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year!, month! - 1, day)
}

/** The weekdays chosen, or else the weekday of the start date (today without one) */
export function resolveWeekdays(draft: RecurrenceDraft, startDate: string): Weekday[] {
  // getDay counts from Sunday
  return draft.weekdays ?? [weekdays[(dayOf(startDate).getDay() + 6) % 7]!]
}

/** The day of the month chosen, or else the day of the start date (today without one) */
export function resolveMonthDay(draft: RecurrenceDraft, startDate: string) {
  return draft.monthDay ?? dayOf(startDate).getDate()
}

const unitNames: Record<Unit, [string, string]> = {
  hour: ['hour', 'hours'],
  day: ['day', 'days'],
  week: ['week', 'weeks'],
  month: ['month', 'months'],
  year: ['year', 'years'],
}

export const unitName = (unit: Unit, count: number) => unitNames[unit][count === 1 ? 0 : 1]

/** Describes how a block repeats, such as "Every 2 weeks on Mon, Wed". Empty for one-time blocks */
export function describeRecurrence(
  block: RecurrenceColumns,
  frequencies: { id: string; name: string }[],
) {
  switch (block.recurrence_kind) {
    case 'schedule': {
      const schedule = parseRule(block.recurrence_rule)
      if (!schedule?.unit || !schedule.every) return 'Repeats'
      const { unit, every } = schedule
      let text = every === 1 ? `Every ${unit}` : `Every ${every} ${unitName(unit, every)}`
      if (unit === 'week' && schedule.weekdays?.length) {
        text += ` on ${schedule.weekdays.map((day) => weekdayNames[day]).join(', ')}`
      }
      if (unit === 'month' && schedule.monthDay !== undefined) {
        text +=
          schedule.monthDay === lastDayOfMonth ? ' on the last day' : ` on day ${schedule.monthDay}`
      }
      return text
    }
    case 'per_period': {
      const times = block.times_per_period ?? 1
      return `${times === 1 ? 'Once' : `${times} times`} per ${block.period}`
    }
    case 'general':
      if (!block.frequency_id) return 'No set schedule'
      return frequencies.find((item) => item.id === block.frequency_id)?.name ?? 'Repeats'
    default:
      return ''
  }
}
