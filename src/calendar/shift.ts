import { buildRule, parseRule, weekdays } from '@/blocks/recurrence'
import type { Block } from '@/data/blocks'
import type { Change, Scope } from './changes'
import { addDays, parseDay, startOfWeek } from './dates'
import { dayOf, type Placement } from './occurrences'

/** What moving a repeating block to other days means for its series */

/** 0 for Monday */
const weekdayIndex = (day: string) => (parseDay(day).getDay() + 6) % 7

export interface SeriesShift {
  rule: string
  /** Days the series' start date moves */
  startShift: number
  /** Days the saved instances move */
  dayShift: number
  /** For weekly blocks: the weekday that moves, 1 for Monday. Null moves every saved day */
  weekday: number | null
}

/** The series after the instance on `on` is moved by some days */
export function seriesShift(block: Block, on: string, days: number): SeriesShift {
  const target = addDays(on, days)
  const schedule = parseRule(block.recurrence_rule)!
  const unit = schedule.unit!
  const from = weekdays[weekdayIndex(on)]!
  const to = weekdays[weekdayIndex(target)]!

  const rule = buildRule({
    every: schedule.every ?? 1,
    unit,
    // In a weekly block, only the weekday that was dragged changes
    weekdays: (schedule.weekdays ?? []).map((day) => (day === from ? to : day)),
    monthDay: unit === 'month' ? parseDay(target).getDate() : 1,
  })
  const picksDays = unit === 'week' || unit === 'month'
  return {
    rule,
    // A rule that picks its own days only needs to have started by the new one
    startShift: picksDays ? Math.min(0, days) : days,
    dayShift: days,
    weekday: unit === 'week' ? weekdayIndex(on) + 1 : null,
  }
}

const everyScope: Scope[] = ['one', 'future', 'all']

export interface Choices {
  scopes: Scope[]
  /** Why some are missing */
  reason?: string
}

const only = (reason: string): Choices => ({ scopes: ['one'], reason })

/** Which repeats a change to one instance can apply to */
export function scopesFor(placement: Placement, change: Change): Choices {
  const found = seriesScopes(placement, change)
  const retimed = change.start !== undefined || change.length !== undefined || Boolean(change.days)
  // A habit's past days stay as they were
  if (!placement.slot || !placement.block.habit_direction || !retimed) return found
  const scopes = found.scopes.filter((scope) => scope !== 'all')
  return { ...found, scopes: scopes.length ? scopes : ['one'] }
}

function seriesScopes(placement: Placement, change: Change): Choices {
  const { block, slot, from } = placement
  if (!slot) return { scopes: everyScope }
  // Only a schedule has a series whose times can be moved
  if (block.recurrence_kind !== 'schedule') return { scopes: ['one'] }
  if (!change.days) {
    // A series that repeats within a day can't be split partway through it
    return { scopes: slot.hourly ? ['one', 'all'] : everyScope }
  }

  if (slot.hourly)
    return only('A block that repeats by the hour can only move one at a time to another day.')
  if (dayOf(from) !== slot.on) return only('This one was already moved on its own.')

  const target = addDays(slot.on, change.days)
  const schedule = parseRule(block.recurrence_rule)!
  const every = schedule.every ?? 1
  if (schedule.unit === 'day' && every === 1) {
    return only('This block repeats every day, so the other repeats already cover each day.')
  }
  if (schedule.unit === 'month' && target.slice(0, 7) !== slot.on.slice(0, 7)) {
    return only('A monthly block can change its day within the month only.')
  }
  if (schedule.unit === 'week') {
    const days = schedule.weekdays ?? []
    const to = weekdays[weekdayIndex(target)]!
    if (days.includes(to)) return only('The block already repeats on that weekday.')
    if (every > 1 && startOfWeek(target, 'monday') !== startOfWeek(slot.on, 'monday')) {
      return only('A block that skips weeks can change its day within the week only.')
    }
    // Moving back past another of its weekdays would repeat that day in both parts of a split
    const passed = Array.from(
      { length: Math.max(0, -change.days) },
      (_, index) => weekdays[weekdayIndex(addDays(target, index))]!,
    )
    if (passed.some((day, index) => index > 0 && days.includes(day))) {
      return { scopes: ['one', 'all'] }
    }
  }
  return { scopes: everyScope }
}
