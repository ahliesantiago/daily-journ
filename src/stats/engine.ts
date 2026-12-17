import { addDays, addMonths } from '@/calendar/dates'
import { placementsOnDay } from '@/calendar/occurrences'
import type { Block, Progress } from '@/data/blocks'
import type { WeekStart } from '@/data/settings'
import { amountOf, dailyGoal, markedDone, periodRange, reached, trackingOf } from '@/habits/habit'

/**
 * What happened each time a block was due. Skipped and missed times count against a rate,
 * cancelled ones don't count at all, and today's open ones wait until the day is over
 */
export type Outcome = 'done' | 'missed' | 'skipped' | 'cancelled' | 'pending'

export interface Occasion {
  /** The day it was due. For a goal per week or month, the last day of that week or month */
  day: string
  outcome: Outcome
  /** For a done block with times: how long it lasted */
  minutes: number
}

/**
 * How a block is counted: by the day, by the week or month, with no schedule to be
 * counted against, or once
 */
export type Shape = 'daily' | 'periodic' | 'loose' | 'once'

export interface Context {
  today: string
  weekStartsOn: WeekStart
  defaultDuration: number
  progress: Progress[]
  habitType: string | undefined
}

export interface BlockStats {
  /** For a habit saved in parts, the part it is now */
  block: Block
  /** Every part of a habit changed from a date onward, or just the block */
  parts: Block[]
  shape: Shape
  /** Everything from the start of the window, in order. Streaks look at all of it */
  occasions: Occasion[]
  /** For a block with no schedule: the days it was done */
  doneDays: string[]
}

export function shapeOf(block: Block): Shape {
  if (block.recurrence_kind === 'general') return 'loose'
  if (block.recurrence_kind === 'per_period' && block.period !== 'day') return 'periodic'
  if (block.recurrence_kind === 'none') return 'once'
  return 'daily'
}

function outcomeOf(status: string | null, day: string, today: string): Outcome {
  if (status === 'completed') return 'done'
  if (status === 'skipped') return 'skipped'
  if (status === 'cancelled') return 'cancelled'
  return day < today ? 'missed' : 'pending'
}

/** Every time a block was due from `first` until `end`, as it turned out */
export function occasionsOf(block: Block, first: string, end: string, context: Context) {
  const { today, weekStartsOn, defaultDuration, progress, habitType } = context
  const found: Occasion[] = []

  if (block.recurrence_kind === 'general') return found

  if (block.recurrence_kind === 'per_period' && block.period !== 'day') {
    const period = block.period as 'week' | 'month'
    const tracking = trackingOf(block, habitType)
    const target = block.times_per_period ?? tracking?.target ?? 1
    let at = periodRange(period, first, weekStartsOn).first
    // A period that began before the window can't be counted whole
    if (at < first) at = period === 'week' ? addDays(at, 7) : addMonths(at, 1)
    while (at <= end) {
      const { last: finish } = periodRange(period, at, weekStartsOn)
      const begun = !block.start_date || finish >= block.start_date
      const over = block.repeat_until !== null && at > block.repeat_until
      if (begun && !over) {
        const amount = amountOf(block, progress, period, at, weekStartsOn)
        const ended = finish < today
        found.push({
          day: finish,
          outcome: amount >= target ? 'done' : ended ? 'missed' : 'pending',
          minutes: 0,
        })
      }
      at = period === 'week' ? addDays(at, 7) : addMonths(at, 1)
    }
    return found
  }

  if (block.recurrence_kind === 'none') {
    if (!block.start_date || block.start_date < first || block.start_date > end) return found
    const [placement] = placementsOnDay(block, block.start_date, defaultDuration)
    if (!placement) return found
    found.push({
      day: block.start_date,
      outcome: outcomeOf(placement.status, block.start_date, today),
      minutes:
        placement.status === 'completed' && placement.kind === 'timed' ? placement.length : 0,
    })
    return found
  }

  const tracking = trackingOf(block, habitType)
  const goal = dailyGoal(tracking)
  const from = block.start_date && block.start_date > first ? block.start_date : first
  for (let day = from; day <= end; day = addDays(day, 1)) {
    const placements = placementsOnDay(block, day, defaultDuration)
    if (placements.length === 0) continue
    // A goal reached counts, even before the block is marked
    const met = goal && reached(amountOf(block, progress, 'day', day, weekStartsOn), tracking)
    const minutesOf = (items: typeof placements) =>
      items.filter((item) => item.kind === 'timed').reduce((sum, item) => sum + item.length, 0)
    // A habit's day is one occasion, however many instances it has
    if (block.habit_direction) {
      const done = met || markedDone(placements, goal)
      const all = (status: string) => placements.every((item) => item.status === status)
      found.push({
        day,
        outcome: done
          ? 'done'
          : all('skipped')
            ? 'skipped'
            : all('cancelled')
              ? 'cancelled'
              : outcomeOf(null, day, today),
        // The time of the instances done, or of all of them when the goal did it
        minutes: done
          ? minutesOf(placements.filter((item) => item.status === 'completed')) ||
            (met ? minutesOf(placements) : 0)
          : 0,
      })
      continue
    }
    for (const placement of placements) {
      const outcome = met ? 'done' : outcomeOf(placement.status, day, today)
      found.push({
        day,
        outcome,
        minutes: outcome === 'done' && placement.kind === 'timed' ? placement.length : 0,
      })
    }
  }
  return found
}

/** The days a block with no schedule was done */
export function doneDaysOf(block: Block, first: string, end: string) {
  return (block.occurrences ?? [])
    .filter((row) => !row.removed && row.status === 'completed')
    .map((row) => row.moved_to ?? row.occurs_on)
    .filter((day) => day >= first && day <= end)
    .sort()
}

export function statsOf(block: Block, first: string, end: string, context: Context): BlockStats {
  const shape = shapeOf(block)
  return {
    block,
    parts: [block],
    shape,
    occasions: occasionsOf(block, first, end, context),
    doneDays: shape === 'loose' ? doneDaysOf(block, first, end) : [],
  }
}

const outranks = (a: Outcome, b: Outcome) => a === 'done' && b !== 'done'

/**
 * A habit changed from a date onward is saved in parts, one for how it was and one for
 * how it is from then. They are counted as one habit, as it is now
 */
export function joinParts(all: BlockStats[]): BlockStats[] {
  const joined: BlockStats[] = []
  const habits = new Map<string, BlockStats[]>()
  for (const item of all) {
    const habit = item.block.habit_id
    if (!habit) {
      joined.push(item)
      continue
    }
    if (!habits.has(habit)) {
      habits.set(habit, [])
      joined.push(item)
    }
    habits.get(habit)!.push(item)
  }
  return joined.map((item) => {
    const parts = item.block.habit_id ? habits.get(item.block.habit_id)! : [item]
    if (parts.length === 1) return item
    const latest = parts.find((part) => !part.block.replaced_by) ?? parts[parts.length - 1]!
    // A week or month the change fell in is counted by both parts: done by either is done
    const byDay = new Map<string, Occasion>()
    for (const occasion of parts.flatMap((part) => part.occasions)) {
      const kept = byDay.get(occasion.day)
      if (!kept || outranks(occasion.outcome, kept.outcome)) byDay.set(occasion.day, occasion)
    }
    return {
      block: latest.block,
      parts: parts.map((part) => part.block),
      shape: latest.shape,
      occasions: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
      doneDays: [...new Set(parts.flatMap((part) => part.doneDays))].sort(),
    }
  })
}

export interface Summary {
  done: number
  missed: number
  skipped: number
  cancelled: number
  /** Done out of what was due. Empty when nothing was due */
  rate: number | null
  minutes: number
}

const countable = (outcome: Outcome) => outcome !== 'cancelled' && outcome !== 'pending'

/** Totals for the occasions that fall between two days */
export function summarize(occasions: Occasion[], first: string, last: string): Summary {
  const total: Summary = { done: 0, missed: 0, skipped: 0, cancelled: 0, rate: null, minutes: 0 }
  for (const occasion of occasions) {
    if (occasion.day < first || occasion.day > last) continue
    if (occasion.outcome === 'pending') continue
    total[occasion.outcome] += 1
    total.minutes += occasion.minutes
  }
  const due = total.done + total.missed + total.skipped
  total.rate = due > 0 ? total.done / due : null
  return total
}

/**
 * Streaks of being done each time. A skipped or missed time breaks one, since it was due.
 * For a goal per week or month, each week or month is a time, and only reaching the goal
 * matters, so a skip only hurts when it keeps the goal out of reach. A time that is still
 * open doesn't break anything
 */
export function streaks(occasions: Occasion[]) {
  const counted = occasions.filter((occasion) => countable(occasion.outcome))
  let best = 0
  let run = 0
  for (const occasion of counted) {
    run = occasion.outcome === 'done' ? run + 1 : 0
    best = Math.max(best, run)
  }
  return { current: run, best }
}

/** Streaks apply to blocks counted by the day, week or month, not to one-offs */
export const hasStreak = (stats: BlockStats) =>
  stats.shape === 'daily' || stats.shape === 'periodic'

/** What was counted for a whole group of blocks, per day */
export interface DayTotal {
  day: string
  done: number
  due: number
}

/** The days' totals, for blocks together */
export function perDay(all: BlockStats[], first: string, last: string): Map<string, DayTotal> {
  const days = new Map<string, DayTotal>()
  for (const { occasions } of all) {
    for (const occasion of occasions) {
      if (occasion.day < first || occasion.day > last || !countable(occasion.outcome)) continue
      const entry = days.get(occasion.day) ?? { day: occasion.day, done: 0, due: 0 }
      entry.due += 1
      if (occasion.outcome === 'done') entry.done += 1
      days.set(occasion.day, entry)
    }
  }
  return days
}

/** How rated blocks were rated, as a share of their scale, between two days */
export function averageRating(parts: Block[], first: string, last: string) {
  const scores: number[] = []
  for (const block of parts) {
    if (block.rating && block.rating_of && block.start_date) {
      if (block.start_date >= first && block.start_date <= last) {
        scores.push(block.rating / block.rating_of)
      }
    }
    for (const row of block.occurrences ?? []) {
      const day = row.moved_to ?? row.occurs_on
      if (row.removed || !row.rating || !row.rating_of || day < first || day > last) continue
      scores.push(row.rating / row.rating_of)
    }
  }
  if (scores.length === 0) return null
  return {
    share: scores.reduce((sum, score) => sum + score, 0) / scores.length,
    count: scores.length,
  }
}
