import { periodRange } from './habit'
import { placementsOnDay } from '@/calendar/occurrences'
import { ratingOf } from '@/ratings/rating'
import { blocks, type Block } from '@/data/blocks'
import type { WeekStart } from '@/data/settings'

/**
 * Habits counted in times, each of which is a record of its own: the ones without a set
 * schedule, and the ones done so many times a week or month. Daily counts and goals with a
 * unit are amounts instead, and so are habits to kick
 */
export const countsRecords = (block: Block) =>
  block.habit_direction === 'positive' &&
  block.completion_kind === 'simple' &&
  (block.recurrence_kind === 'general' ||
    (block.recurrence_kind === 'per_period' && block.period !== 'day'))

/** How many times a habit was done between two days */
export function doneBetween(block: Block, first: string, last: string) {
  return (block.occurrences ?? []).filter((row) => {
    const day = row.moved_to ?? row.occurs_on
    return !row.removed && row.status === 'completed' && day >= first && day <= last
  }).length
}

/** How many times in the period a day is in, or on the day for a habit without one */
export function timesDone(block: Block, day: string, weekStartsOn: WeekStart) {
  const period = block.recurrence_kind === 'per_period' ? (block.period as 'week' | 'month') : 'day'
  const { first, last } = periodRange(period, day, weekStartsOn)
  return doneBetween(block, first, last)
}

/**
 * Records that a habit was done on a day, or takes that back. A record planned for the day
 * is used when there is one. Gives the record that was newly completed
 */
export async function markDone(block: Block, day: string, done: boolean) {
  // Read again, since what is on screen may be from before earlier taps
  const fresh = await blocks.get(block.id, day)
  const found = placementsOnDay(fresh, day, 30)
  if (!done) {
    for (const { slot, status, changed } of found) {
      if (status !== 'completed' || !slot) continue
      // A record the tick made, with nothing of its own, leaves no trace
      if (
        slot.added &&
        !changed &&
        !ratingOf(fresh, slot) &&
        found.every((item) => item.kind === 'unfixed')
      ) {
        await blocks.removeInstance(block.id, slot)
      } else await blocks.saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status: null })
    }
    return
  }
  if (found.some((item) => item.status === 'completed')) return
  const planned = found.find((item) => item.slot && !item.status)?.slot
  if (planned) {
    const slot = { on: planned.on, at: planned.at }
    await blocks.saveOccurrence(block.id, slot, { status: 'completed' })
    return slot
  }
  return blocks.addInstance(block.id, day, null, null, 'completed')
}
