import { isAllDay } from '@/blocks/allDay'
import type { Placement } from './occurrences'

/** Whether a placement is a block meant to take the whole day, which goes in the all-day band */
export const inAllDayBand = ({ kind, everyDay, block }: Placement) =>
  kind === 'unfixed' && !everyDay && isAllDay(block)

/** An all-day block drawn as one bar across the days it lasts, within the days on show */
export interface Bar {
  placement: Placement
  /** Which of the days on show it starts and ends on, counting from 0 */
  first: number
  last: number
  /** Which line of the band it sits on, counting from 0 */
  row: number
}

/**
 * Lines up the all-day blocks of some days as bars. A block that lasts several days is one
 * bar, and bars that would cross are put on separate lines, the longest and earliest first
 */
export function packBars(days: string[], onDay: (day: string) => Placement[]): Bar[] {
  const found = new Map<string, Omit<Bar, 'row'>>()
  days.forEach((day, index) => {
    for (const placement of onDay(day)) {
      const bar = found.get(placement.key)
      if (bar) bar.last = index
      else found.set(placement.key, { placement, first: index, last: index })
    }
  })

  const rows: number[] = []
  const order = [...found.values()].sort(
    (a, b) =>
      a.first - b.first ||
      b.last - a.last ||
      a.placement.block.title.localeCompare(b.placement.block.title) ||
      a.placement.key.localeCompare(b.placement.key),
  )
  return order.map((bar) => {
    // The first line where the last bar there has ended
    let row = rows.findIndex((end) => end < bar.first)
    if (row === -1) row = rows.length
    rows[row] = bar.last
    return { ...bar, row }
  })
}
