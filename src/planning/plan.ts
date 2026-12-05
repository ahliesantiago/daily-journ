import type { Placement } from '@/calendar/occurrences'
import { dayOf, placementsOnDay } from '@/calendar/occurrences'
import { addDays, addMonths, startOfWeek } from '@/calendar/dates'
import { addMinutes, split } from '@/blocks/datetime'
import { descendantsOf } from '@/blocks/family'
import type { Block, BlockChanges, Slot } from '@/data/blocks'
import type { WeekStart } from '@/data/settings'

/** Putting blocks on a day: which are on offer, and what placing one saves */

/** Where a block is put: a day, at a time or without one */
export interface Target {
  day: string
  /** HH:MM, or null for "No Fixed Schedule" */
  time: string | null
  /** No time was chosen at all, so a habit takes its usual one */
  usual?: boolean
}

export interface Offer {
  block: Block
  /** Where it already is on the day */
  here: Placement[]
}

/**
 * The blocks on offer for a day: repeating blocks that haven't ended, and one-time blocks
 * waiting for a date (habits also when they are dated elsewhere)
 */
export function offers(
  plannable: Block[],
  onDay: Block[],
  day: string,
  habitTypeId: string | undefined,
  defaultDuration: number,
): Offer[] {
  // The day's blocks come with their saved days, which tell where each already is
  const detailed = new Map(onDay.map((block) => [block.id, block]))
  // Of a habit's parts, one that hasn't begun gives way to the one running on the day
  const waits = (block: Block) =>
    Boolean(block.habit_id && block.start_date && block.start_date > day) &&
    plannable.some(
      (other) =>
        other.id !== block.id &&
        other.habit_id === block.habit_id &&
        (!other.start_date || other.start_date <= day) &&
        (!other.repeat_until || other.repeat_until >= day),
    )
  return plannable.flatMap((listed): Offer[] => {
    const block = detailed.get(listed.id) ?? listed
    if (waits(block)) return []
    // A daily count's standing place doesn't make it planned
    const here = placementsOnDay(block, day, defaultDuration).filter((item) => !item.everyDay)
    if (block.recurrence_kind !== 'none') {
      const ended = block.repeat_until !== null && block.repeat_until < day
      return ended ? [] : [{ block, here }]
    }
    // A one-time block that is finished, or given up on, needs no planning
    if (block.status) return []
    const waiting = block.start_date === null
    const habit = block.type_id === habitTypeId && here.length === 0
    return waiting || habit ? [{ block, here }] : []
  })
}

/** The days of the period a day is in, for blocks that repeat so many times per period */
export function periodOf(block: Block, day: string, weekStartsOn: WeekStart) {
  if (block.period === 'week') {
    const first = startOfWeek(day, weekStartsOn)
    return { first, last: addDays(first, 6) }
  }
  if (block.period === 'month') {
    const first = `${day.slice(0, 7)}-01`
    return { first, last: addDays(addMonths(first, 1), -1) }
  }
  return { first: day, last: day }
}

/** "2 of 8 planned" for a block that repeats so many times per period. Otherwise empty */
export function progressText(
  block: Block,
  added: { block_id: string; occurs_on: string; moved_to: string | null }[],
  day: string,
  weekStartsOn: WeekStart,
) {
  if (block.recurrence_kind !== 'per_period') return ''
  const { first, last } = periodOf(block, day, weekStartsOn)
  const count = added.filter((row) => {
    const date = row.moved_to ?? row.occurs_on
    return row.block_id === block.id && date >= first && date <= last
  }).length
  return `${count} of ${block.times_per_period} planned this ${block.period}`
}

/** The length a block remembers from its own times, in minutes. Null without both */
export function ownLength(block: Block) {
  if (!block.start_time || !block.end_time) return null
  const minutes = (time: string) => {
    const [hours, rest] = time.split(':').map(Number)
    return hours! * 60 + rest!
  }
  const days =
    block.start_date && block.end_date
      ? (Date.parse(block.end_date) - Date.parse(block.start_date)) / 86_400_000
      : 0
  const length = days * 1440 + minutes(block.end_time) - minutes(block.start_time)
  // A postponed block that crossed midnight ends the next day
  return length > 0 ? length : length + 1440
}

/** The dates and times of a one-time block put somewhere */
export function placed(
  block: Block,
  target: Target,
  defaultDuration: number,
  timeZone: string,
): BlockChanges {
  if (!target.time) {
    return {
      start_date: target.day,
      end_date: null,
      start_time: null,
      end_time: null,
      time_zone: null,
    }
  }
  const start = `${target.day}T${target.time}`
  const end = split(addMinutes(start, ownLength(block) ?? defaultDuration))
  return {
    start_date: target.day,
    start_time: target.time,
    end_date: end.date,
    end_time: end.time,
    time_zone: timeZone,
  }
}

/**
 * The sub-blocks that were postponed along with a block: undated, and with times inside its
 * own. They come back with it, in the same places
 */
export function returning(
  block: Block,
  subBlocks: Block[],
  target: Target,
  defaultDuration: number,
  timeZone: string,
): { id: string; changes: BlockChanges }[] {
  const length = ownLength(block)
  if (block.start_date || !block.start_time || length === null) return []
  const from = (time: string) => `2000-01-02T${time.slice(0, 5)}`
  const outer = from(block.start_time)
  const outerEnd = addMinutes(outer, length)

  return descendantsOf(subBlocks, block.id)
    .filter((child) => child.recurrence_kind === 'none' && !child.start_date && child.start_time)
    .flatMap((child) => {
      const start = from(child.start_time!)
      const lasts = ownLength(child) ?? defaultDuration
      if (start < outer || addMinutes(start, lasts) > outerEnd) return []
      let time: string | null = null
      if (target.time) {
        const offset = (Date.parse(start) - Date.parse(outer)) / 60_000
        time = split(addMinutes(`${target.day}T${target.time}`, offset)).time
      }
      return [
        { id: child.id, changes: placed(child, { ...target, time }, defaultDuration, timeZone) },
      ]
    })
}

/** An instance the repeat rule put on the day, which could be moved instead of adding another */
export function ruleInstance({ block, here }: Offer) {
  if (block.recurrence_kind !== 'schedule') return undefined
  // A block that repeats within a day is meant to be there more than once
  return here.find((item) => item.slot && !item.slot.added && !item.slot.hourly)
}

/** Whether the existing instance can go to the target. A timed one can't lose its time */
export const canMove = (instance: Placement, target: Target) =>
  Boolean(target.time) && dayOf(instance.from) === target.day

/** The changes that move the existing instance to the target */
export function movedInstance(instance: Placement, target: Target) {
  return {
    slot: { on: instance.slot!.on, at: instance.slot!.at } satisfies Slot,
    changes: {
      start_time: target.time!,
      duration_minutes: instance.hasEnd ? instance.length : null,
    },
  }
}

/** The start and length of a new instance of a repeating block */
export function newInstance(block: Block, target: Target) {
  const usual = target.usual && block.habit_direction ? block.start_time?.slice(0, 5) : undefined
  const startTime = target.time ?? usual ?? null
  return { startTime, duration: startTime ? ownLength(block) : null }
}
