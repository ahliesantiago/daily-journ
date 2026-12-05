import type { Block, DayOverrides, Occurrence } from '@/data/blocks'
import { addDays } from './dates'
import { dayOf, timeOf, type Placement } from './occurrences'

export const overridesOf = (row: Occurrence | undefined) =>
  (row?.overrides ?? null) as DayOverrides | null

/** The block as it is on a day with details of its own */
export function onItsDay(block: Block, row: Occurrence | undefined): Block {
  const overrides = overridesOf(row)
  if (!overrides) return block
  const details: DayOverrides = { ...overrides }
  // These say how the day sits on the calendar, which the placement shows
  delete details.no_time
  delete details.days
  return { ...block, ...details } as Block
}

/** The series a placement is a day of. Its own block, unless the day has details of its own */
export const seriesOf = (placement: Placement) => placement.series ?? placement.block

const dayMinutes = 24 * 60

/** One day of a repeating block, with that day's own dates and times, ready for the form */
export function instanceBlock(placement: Placement): Block {
  const { block, from, length, hasEnd, kind } = placement
  const date = dayOf(from)
  if (kind === 'timed') {
    const to = new Date(from.getTime() + length * 60_000)
    return {
      ...block,
      start_date: date,
      start_time: `${timeOf(from)}:00`,
      end_date: hasEnd ? dayOf(to) : null,
      end_time: hasEnd ? `${timeOf(to)}:00` : null,
    }
  }
  const series = seriesOf(placement)
  const last = placement.lastsDays ?? 0
  return {
    ...block,
    start_date: date,
    start_time: null,
    end_time: null,
    time_zone: null,
    end_date: last > 0 ? addDays(date, last) : series.end_date && !series.start_time ? date : null,
  }
}

/** Whole days between two dates */
export const daysBetween = (first: string, last: string) =>
  Math.round((Date.parse(last) - Date.parse(first)) / (dayMinutes * 60_000))
