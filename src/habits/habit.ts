import { addDays, addMonths, startOfWeek } from '@/calendar/dates'
import { placementsOnDay, type Placement } from '@/calendar/occurrences'
import type { Block, Progress } from '@/data/blocks'
import type { BlockType } from '@/data/templates'
import type { WeekStart } from '@/data/settings'
import { countsRecords, doneBetween, timesDone } from './records'

/** How habits are counted, and when they count as done */

export type Period = 'day' | 'week' | 'month'

/** The names of the default types can't change, so this finds the Habits type reliably */
export const habitTypeOf = (types: BlockType[]) =>
  types.find((type) => type.is_default && type.name === 'Habits')?.id

/** What is counted for a block */
export interface Tracking {
  /** The goal, or the limit for a habit to kick. Null only counts */
  target: number | null
  unit: string
  /** What the count covers */
  period: Period
  /** A habit to kick, where lower is better */
  negative: boolean
}

/** Null when there is nothing to count, and the check mark is all */
export function trackingOf(block: Block, habitType: string | undefined): Tracking | null {
  const negative = block.type_id === habitType && block.habit_direction === 'negative'
  if (block.completion_kind === 'goal' && block.goal_amount !== null) {
    return { target: block.goal_amount, unit: block.goal_unit ?? 'times', period: 'day', negative }
  }
  if (block.recurrence_kind === 'per_period' && block.times_per_period !== null) {
    return {
      target: block.times_per_period,
      unit: 'times',
      period: block.period as Period,
      negative,
    }
  }
  return negative ? { target: null, unit: 'times', period: 'day', negative } : null
}

export function periodRange(period: Period, day: string, weekStartsOn: WeekStart) {
  if (period === 'week') {
    const first = startOfWeek(day, weekStartsOn)
    return { first, last: addDays(first, 6) }
  }
  if (period === 'month') {
    const first = `${day.slice(0, 7)}-01`
    return { first, last: addDays(addMonths(first, 1), -1) }
  }
  return { first: day, last: day }
}

/** The days to read amounts for, to count anything between two days over any period */
export function progressWindow(first: string, last: string, weekStartsOn: WeekStart) {
  const starts = [
    periodRange('week', first, weekStartsOn).first,
    periodRange('month', first, weekStartsOn).first,
  ].sort()
  const ends = [
    periodRange('week', last, weekStartsOn).last,
    periodRange('month', last, weekStartsOn).last,
  ].sort()
  return { first: starts[0]!, last: ends[1]! }
}

export function amountFor(
  blockId: string,
  progress: Progress[],
  period: Period,
  day: string,
  weekStartsOn: WeekStart,
) {
  const { first, last } = periodRange(period, day, weekStartsOn)
  const total = progress
    .filter((row) => row.block_id === blockId && row.logged_on >= first && row.logged_on <= last)
    .reduce((sum, row) => sum + row.amount, 0)
  // Keeps sums of decimals, such as kilometres, from growing tails
  return Math.round(total * 1000) / 1000
}

const periodNames: Record<Period, string> = {
  day: 'today',
  week: 'this week',
  month: 'this month',
}

/** "3 of 8 times today", or "2 times today, limit 1" for a habit to kick */
export function describeAmount(amount: number, tracking: Tracking) {
  const { target, unit, period, negative } = tracking
  const when = periodNames[period]
  if (negative) {
    return `${amount} ${unit} ${when}${target === null ? '' : `, limit ${target}`}`
  }
  return `${amount} of ${target} ${unit} ${when}`
}

export const overLimit = (amount: number, tracking: Tracking) =>
  tracking.negative && tracking.target !== null && amount > tracking.target

export const reached = (amount: number, tracking: Tracking) =>
  !tracking.negative && tracking.target !== null && amount >= tracking.target

/** What stands against a block's goal over the period a day is in */
export function amountOf(
  block: Block,
  progress: Progress[],
  period: Period,
  day: string,
  weekStartsOn: WeekStart,
) {
  return countsRecords(block)
    ? timesDone(block, day, weekStartsOn)
    : amountFor(block.id, progress, period, day, weekStartsOn)
}

/** Whether a habit belongs to a day: it falls on it, has no set day, or has an amount on it */
export function dueOn(block: Block, day: string, progress: Progress[]) {
  if (placementsOnDay(block, day, 30).length > 0) return true
  if (progress.some((row) => row.block_id === block.id && row.logged_on === day)) return true

  const begun = !block.start_date || block.start_date <= day
  const ended = Boolean(block.repeat_until && block.repeat_until < day)
  if (!begun || ended) return false
  if (block.recurrence_kind === 'per_period' || block.recurrence_kind === 'general') return true
  // Waiting without a date, and not finished
  return !block.start_date && (block.recurrence_kind !== 'none' || !block.status)
}

/** A goal counted each day, which ticking an instance adds to */
export const dailyGoal = (tracking: Tracking | null): tracking is Tracking =>
  Boolean(tracking && !tracking.negative && tracking.period === 'day' && tracking.target !== null)

/**
 * Whether a habit's day is marked done by hand. Any instance done does it. With a daily goal,
 * instances add to the goal instead, so only its standing place marks the day, or every
 * instance when it has none
 */
export function markedDone(placements: Placement[], goal: boolean) {
  if (placements.length === 0) return false
  const completed = (item: Placement) => item.status === 'completed'
  if (!goal) return placements.some(completed)
  const standingPlace = placements.filter((item) => item.everyDay)
  return (standingPlace.length > 0 ? standingPlace : placements).every(completed)
}

/** How many instances of a habit were done on a day. The standing place is not one */
export const instancesDone = (placements: Placement[]) =>
  placements.filter((item) => !item.everyDay && item.status === 'completed').length

/**
 * How many times a habit was done on a day, as "4/1" once it is more than the once it needs.
 * Empty for other blocks, and for daily goals, which show their own count
 */
export function timesOnDay(block: Block, day: string, tracking: Tracking | null) {
  if (!block.habit_direction || dailyGoal(tracking)) return ''
  const times = countsRecords(block)
    ? doneBetween(block, day, day)
    : instancesDone(placementsOnDay(block, day, 30))
  return times > 1 ? `${times}/1` : ''
}

/** How a habit stands on a day */
export function standing(
  block: Block,
  day: string,
  progress: Progress[],
  habitType: string | undefined,
  weekStartsOn: WeekStart,
) {
  const placements = placementsOnDay(block, day, 30)
  // The day may have a goal of its own
  const tracking = trackingOf(placements[0]?.block ?? block, habitType)
  const records = countsRecords(block)
  const amount = amountOf(block, progress, tracking?.period ?? 'day', day, weekStartsOn)
  const statuses = placements.length
    ? placements.map((item) => item.status)
    : [block.recurrence_kind === 'none' ? block.status : null]
  const goalMet = Boolean(tracking && reached(amount, tracking))
  const marked =
    placements.length > 0
      ? markedDone(placements, dailyGoal(tracking))
      : statuses[0] === 'completed'
  /** For habits counted in records: whether one was made on this very day */
  const today = records && doneBetween(block, day, day) > 0

  return {
    placements,
    tracking,
    amount,
    records,
    /** What the check mark shows */
    ticked: records ? today : marked || goalMet,
    done: records ? today || goalMet : marked || goalMet,
    /** How many times it was done on the day, however many it needs */
    times: records ? doneBetween(block, day, day) : instancesDone(placements),
    /** Skipped or cancelled habits don't hold their parent back */
    setAside: statuses.every((status) => status === 'skipped' || status === 'cancelled'),
  }
}

/** The count in short, such as "3/8", or "×2" for a habit to kick */
export function shortAmount(amount: number, tracking: Tracking) {
  return tracking.negative ? `×${amount}` : `${amount}/${tracking.target}`
}

/** Whether sub-habits complete their parent. Null when none of them counts */
export function meetsRule(rule: string, children: { done: boolean; setAside: boolean }[]) {
  const counted = children.filter((child) => !child.setAside)
  if (counted.length === 0) return null
  return rule === 'any' ? counted.some((child) => child.done) : counted.every((child) => child.done)
}
