import { RRule } from 'rrule'
import { isAllDay } from '@/blocks/allDay'
import type { Block, Slot } from '@/data/blocks'
import { onItsDay, overridesOf } from './dayDetails'
import { placementOver } from './events'

const minute = 60_000
const dayLength = 24 * 60 * minute

/**
 * Dates and times are worked out as if the clock were UTC, so days are always 24 hours,
 * whatever the device's time zone or daylight saving does. The rrule library works the same way
 */
export function clock(day: string, time: string | null) {
  const [year, month, date] = day.split('-').map(Number)
  const [hours, minutes] = (time ?? '00:00').split(':').map(Number)
  return new Date(Date.UTC(year!, month! - 1, date, hours, minutes))
}

/** A block on a day: either at certain times, or with no fixed schedule */
export interface Placement {
  block: Block
  /** Different for each time a repeating block lands on the day */
  key: string
  kind: 'timed' | 'unfixed'
  /** Minutes after midnight. Blocks that cross midnight are cut at the day's edges */
  startMinutes: number
  endMinutes: number
  /** When this instance starts, on the UTC clock described above */
  from: Date
  /** Minutes from its start to its end. For blocks without an end, the default duration */
  length: number
  /** Whether it has an end of its own */
  hasEnd: boolean
  status: string | null
  /** The column the user put it in, when blocks overlap */
  pane: number | null
  /** Which instance of a repeating block this is. Empty for one-time blocks */
  slot: (Slot & { hourly: boolean; added?: boolean }) | null
  /** The standing place of a block that repeats so many times a day, beside any planned ones */
  everyDay?: boolean
  /** The series as saved, when `block` carries details that only this day has */
  series?: Block
  /** Whether this day of a repeating block differs from its series */
  changed?: boolean
  /** Without a time: the days from its first to its last */
  lastsDays?: number
}

/** The block of a day, and whether that day has changes of its own */
function detailsOf(block: Block, row: NonNullable<Block['occurrences']>[number] | undefined) {
  const own = onItsDay(block, row)
  const moved = row && !row.added && (row.moved_to || row.start_time)
  return {
    block: own,
    ...(own === block ? {} : { series: block }),
    ...(row?.overrides || moved ? { changed: true } : {}),
  }
}

const pad = (value: number) => String(value).padStart(2, '0')

export const dayOf = (date: Date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`

/** HH:MM */
export const timeOf = (date: Date) => `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`

/** The instances added by hand that land on a day */
function addedOnDay(block: Block, day: string, defaultDuration: number): Placement[] {
  const dayStart = clock(day, null)
  const dayEnd = new Date(dayStart.getTime() + dayLength)

  return (block.occurrences ?? []).flatMap((row): Placement[] => {
    if (!row.added) return []
    const date = row.moved_to ?? row.occurs_on
    const shared = {
      ...detailsOf(block, row),
      key: `${block.id}-added-${row.occurs_on}-${row.occurs_at}`,
      slot: { on: row.occurs_on, at: row.occurs_at, hourly: false, added: true },
      status: row.status,
      pane: row.pane_position,
    }
    if (!row.start_time) {
      if (date !== day) return []
      return [
        {
          ...shared,
          kind: 'unfixed',
          startMinutes: 0,
          endMinutes: 24 * 60,
          from: dayStart,
          length: 24 * 60,
          hasEnd: false,
        },
      ]
    }
    const from = clock(date, row.start_time)
    const length = row.duration_minutes ?? defaultDuration
    const to = new Date(from.getTime() + length * minute)
    if (from >= dayEnd || to <= dayStart) return []
    return [
      {
        ...shared,
        kind: 'timed',
        startMinutes: Math.max(0, (from.getTime() - dayStart.getTime()) / minute),
        endMinutes: Math.min(24 * 60, (to.getTime() - dayStart.getTime()) / minute),
        from,
        length,
        hasEnd: row.duration_minutes !== null,
      },
    ]
  })
}

/**
 * A repeat rule remembers the days it has worked out, so it is kept for the next time a
 * day is asked about. Statistics ask about hundreds of days in a row
 */
const rules = new Map<string, RRule>()

function ruleFor(text: string, start: Date, until: string | null) {
  const key = `${text}|${start.getTime()}|${until ?? ''}`
  let rule = rules.get(key)
  if (!rule) {
    // Rules that are no longer asked about shouldn't pile up
    if (rules.size > 500) rules.clear()
    rule = new RRule({
      ...RRule.parseString(text),
      dtstart: start,
      until: until ? clock(until, '23:59') : null,
    })
    rules.set(key, rule)
  }
  return rule
}

/** Where a block lands on a day. Repeating blocks can land more than once. Often not at all */
export function placementsOnDay(block: Block, day: string, defaultDuration: number): Placement[] {
  const found = [
    ...ownPlacements(block, day, defaultDuration),
    ...addedOnDay(block, day, defaultDuration),
  ]
  return found.map((item) =>
    item.block.auto_completes && !item.status && placementOver(item)
      ? { ...item, status: 'completed' }
      : item,
  )
}

/**
 * A block that repeats so many times a day has no set times, so it has no fixed schedule on
 * each day from its start. Its status is kept per day, and a day can be changed on its own
 */
function everyDay(block: Block, day: string, defaultDuration: number): Placement[] {
  if (block.period !== 'day') return []
  const saved = (block.occurrences ?? []).filter(
    (row) => !row.added && row.occurs_at.startsWith('00:00'),
  )
  const inSeries = (on: string) =>
    on >= block.start_date! && !(block.repeat_until && on > block.repeat_until)
  // The day itself, and any others moved to it
  const days = new Set(inSeries(day) ? [day] : [])
  for (const row of saved) if (row.moved_to === day) days.add(row.occurs_on)

  return [...days].flatMap((on): Placement[] => {
    const row = saved.find((item) => item.occurs_on === on)
    const date = row?.moved_to ?? on
    if (row?.removed || date !== day) return []
    const shared = {
      ...detailsOf(block, row),
      key: `${block.id}-daily-${on}`,
      status: row?.status ?? null,
      pane: row?.pane_position ?? null,
      slot: { on, at: '00:00', hourly: false },
      everyDay: true,
    }
    const dayStart = clock(day, null)
    if (!row?.start_time) {
      return [
        {
          ...shared,
          kind: 'unfixed',
          startMinutes: 0,
          endMinutes: 24 * 60,
          from: dayStart,
          length: 24 * 60,
          hasEnd: false,
        },
      ]
    }
    const from = clock(day, row.start_time)
    const length = row.duration_minutes ?? defaultDuration
    const startMinutes = (from.getTime() - dayStart.getTime()) / minute
    return [
      {
        ...shared,
        kind: 'timed',
        startMinutes,
        endMinutes: Math.min(24 * 60, startMinutes + length),
        from,
        length,
        hasEnd: row.duration_minutes !== null,
      },
    ]
  })
}

/** Where the block's own dates and repeat rule put it */
function ownPlacements(block: Block, day: string, defaultDuration: number): Placement[] {
  if (!block.start_date) return []
  if (block.recurrence_kind === 'per_period') return everyDay(block, day, defaultDuration)
  // Repeats without a day. It waits under Unscheduled, and the Planning page puts it on one
  if (block.recurrence_kind === 'general') return []

  const start = clock(block.start_date, block.start_time)
  // An all-day block takes its dates, whole, however its times are saved
  const timed = Boolean(block.start_time) && !isAllDay(block)
  let length: number
  if (timed) {
    const end = block.end_time
      ? clock(block.end_date ?? block.start_date, block.end_time)
      : new Date(start.getTime() + defaultDuration * minute)
    length = end.getTime() - start.getTime()
  } else {
    const last = block.end_date ? clock(block.end_date, null) : clock(block.start_date, null)
    length = last.getTime() - clock(block.start_date, null).getTime()
  }

  const dayStart = clock(day, null)
  const dayEnd = new Date(dayStart.getTime() + dayLength)

  const repeats = block.recurrence_kind === 'schedule' && Boolean(block.recurrence_rule)
  const hourly = repeats && block.recurrence_rule!.includes('FREQ=HOURLY')
  const changed = repeats ? (block.occurrences ?? []).filter((row) => !row.added) : []

  let starts = [start]
  if (repeats) {
    // A day made longer than the series can reach further into the next
    const longest = Math.max(
      length,
      ...changed.map((row) => (row.duration_minutes ?? 0) * minute),
      ...changed.map((row) => (overridesOf(row)?.days ?? 0) * dayLength),
    )
    try {
      const rule = ruleFor(block.recurrence_rule!, start, block.repeat_until)
      // Starts from before the day count too, when the block lasts into it
      starts = rule.between(new Date(dayStart.getTime() - longest), dayEnd, true)
    } catch {
      return []
    }
  }

  // Days moved here from outside the window
  for (const row of changed) {
    if (!row.moved_to) continue
    const planned = clock(row.occurs_on, hourly ? row.occurs_at : block.start_time)
    if (!starts.some((item) => item.getTime() === planned.getTime())) starts.push(planned)
  }

  return starts.flatMap((planned): Placement[] => {
    const key = `${block.id}-${planned.getTime()}`
    const slot = repeats
      ? { on: dayOf(planned), at: hourly ? timeOf(planned) : '00:00', hourly }
      : null
    const row = slot
      ? changed.find((item) => item.occurs_on === slot.on && item.occurs_at.slice(0, 5) === slot.at)
      : undefined
    // A deleted day
    if (row?.removed) return []
    const own = overridesOf(row)
    const shared = {
      ...detailsOf(block, row),
      key,
      slot,
      status: repeats ? (row?.status ?? null) : block.status,
      pane: row?.pane_position ?? block.pane_position,
    }

    // This instance may have been moved to another day
    const date = row?.moved_to ?? dayOf(planned)
    // A day of a series without times can still be given one
    if ((timed && !own?.no_time) || row?.start_time) {
      // And moved or resized within it
      const from = clock(date, row?.start_time ?? timeOf(planned))
      const usual = timed ? length : defaultDuration * minute
      const lasts = row?.duration_minutes ? row.duration_minutes * minute : usual
      const to = new Date(from.getTime() + lasts)
      if (from >= dayEnd || to <= dayStart) return []
      return [
        {
          ...shared,
          kind: 'timed',
          startMinutes: Math.max(0, (from.getTime() - dayStart.getTime()) / minute),
          endMinutes: Math.min(24 * 60, (to.getTime() - dayStart.getTime()) / minute),
          from,
          length: lasts / minute,
          hasEnd: Boolean(block.end_time) || Boolean(row?.duration_minutes),
        },
      ]
    }
    // Without times, a block takes its dates, whole
    const first = clock(date, null)
    const lasts = own?.days !== undefined ? own.days * dayLength : timed ? 0 : length
    const last = new Date(first.getTime() + lasts)
    if (dayStart < first || dayStart > last) return []
    return [
      {
        ...shared,
        kind: 'unfixed',
        startMinutes: 0,
        endMinutes: 24 * 60,
        from: first,
        length: 24 * 60,
        hasEnd: false,
        lastsDays: lasts / dayLength,
      },
    ]
  })
}
