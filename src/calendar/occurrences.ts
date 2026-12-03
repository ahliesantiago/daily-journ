import { RRule } from 'rrule'
import type { Block } from '@/data/blocks'

const minute = 60_000
const dayLength = 24 * 60 * minute

/**
 * Dates and times are worked out as if the clock were UTC, so days are always 24 hours,
 * whatever the device's time zone or daylight saving does. The rrule library works the same way
 */
function clock(day: string, time: string | null) {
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
}

/** Where a block lands on a day. Repeating blocks can land more than once. Often not at all */
export function placementsOnDay(block: Block, day: string, defaultDuration: number): Placement[] {
  if (!block.start_date) return []
  // These repeat without a day. The Planning page puts them on one
  if (block.recurrence_kind === 'per_period' || block.recurrence_kind === 'general') return []

  const start = clock(block.start_date, block.start_time)
  const timed = Boolean(block.start_time)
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

  let starts = [start]
  if (block.recurrence_kind === 'schedule' && block.recurrence_rule) {
    try {
      const rule = new RRule({
        ...RRule.parseString(block.recurrence_rule),
        dtstart: start,
        until: block.repeat_until ? clock(block.repeat_until, '23:59') : null,
      })
      // Starts from before the day count too, when the block lasts into it
      starts = rule.between(new Date(dayStart.getTime() - length), dayEnd, true)
    } catch {
      return []
    }
  }

  return starts.flatMap((from): Placement[] => {
    const key = `${block.id}-${from.getTime()}`
    if (timed) {
      const to = new Date(from.getTime() + length)
      if (from >= dayEnd || to <= dayStart) return []
      return [
        {
          block,
          key,
          kind: 'timed',
          startMinutes: Math.max(0, (from.getTime() - dayStart.getTime()) / minute),
          endMinutes: Math.min(24 * 60, (to.getTime() - dayStart.getTime()) / minute),
        },
      ]
    }
    // Without times, a block takes its dates, whole
    const first = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()))
    const last = new Date(first.getTime() + length)
    if (dayStart < first || dayStart > last) return []
    return [{ block, key, kind: 'unfixed', startMinutes: 0, endMinutes: 24 * 60 }]
  })
}
