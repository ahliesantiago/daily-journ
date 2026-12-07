import type { Block } from '@/data/blocks'
import type { Placement } from './occurrences'

/**
 * Blocks of a type that completes by itself, such as Events and Appointments, aren't marked
 * as completed by hand: they count as completed once they are over, unless cancelled or
 * postponed.
 * Over means past the end, or past the start when there is no end. Without a time, past the
 * last day. Nothing is saved for this: it follows from the clock
 */

const minute = 60_000
const dayLength = 24 * 60 * minute

/** A moment on the same UTC-based clock the calendar uses (see occurrences.ts) */
function clockOf(day: string, time: string | null) {
  const [year, month, date] = day.split('-').map(Number)
  const [hours, minutes] = (time ?? '00:00').split(':').map(Number)
  return Date.UTC(year!, month! - 1, date, hours, minutes)
}

const clockNow = (now: Date) =>
  Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes())

/** The days a block without times takes after its first */
const extraDays = (block: Block) =>
  block.end_date && block.start_date
    ? (clockOf(block.end_date, null) - clockOf(block.start_date, null)) / dayLength
    : 0

/** Whether one instance of a block is over */
export function placementOver(placement: Placement, now = new Date()) {
  const { kind, from, length, hasEnd, block } = placement
  const end =
    kind === 'timed'
      ? from.getTime() + (hasEnd ? length * minute : 0)
      : from.getTime() + (extraDays(block) + 1) * dayLength
  return end <= clockNow(now)
}

/** The status of a one-time block as it counts: one that completes by itself is completed once past */
export function blockStatus(block: Block, now = new Date()) {
  if (
    block.status ||
    !block.auto_completes ||
    block.recurrence_kind !== 'none' ||
    !block.start_date
  ) {
    return block.status
  }
  const end = block.start_time
    ? block.end_time
      ? clockOf(block.end_date ?? block.start_date, block.end_time)
      : clockOf(block.start_date, block.start_time)
    : clockOf(block.start_date, null) + (extraDays(block) + 1) * dayLength
  return end <= clockNow(now) ? 'completed' : null
}
