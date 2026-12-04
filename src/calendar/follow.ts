import { RRule } from 'rrule'
import type { BlockInput } from '@/blocks/schemas'
import { descendantsOf } from '@/blocks/family'
import type { Block, BlockChanges } from '@/data/blocks'
import { planChange, step, type Action, type Change, type Scope } from './changes'
import { clock, dayOf, placementsOnDay, timeOf, type Placement } from './occurrences'
import { scopesFor } from './shift'

/** Which sub-blocks move along with their parent, and where they end up */

const minute = 60_000
const dayMinutes = 24 * 60

const endOf = (placement: Placement) => placement.from.getTime() + placement.length * minute

/**
 * The blocks on a day that are inside a parent's hours and belong to it, at any depth.
 * These are the ones that move with it
 */
export function carried(parent: Placement, day: Placement[], subBlocks: Block[]): Placement[] {
  if (parent.kind !== 'timed') return []
  const inside = new Set(descendantsOf(subBlocks, parent.block.id).map((block) => block.id))
  return day.filter(
    (item) =>
      item.kind === 'timed' &&
      inside.has(item.block.id) &&
      item.from >= parent.from &&
      endOf(item) <= endOf(parent),
  )
}

/** New dates and times for a one-time block that starts at `from` */
function oneTime(block: Block, from: Date): BlockChanges {
  const changes: BlockChanges = { start_date: dayOf(from) }
  const shift = from.getTime() - clock(block.start_date!, block.start_time).getTime()
  if (block.start_time) changes.start_time = timeOf(from)
  if (block.end_time) {
    const to = new Date(
      clock(block.end_date ?? block.start_date!, block.end_time).getTime() + shift,
    )
    changes.end_date = dayOf(to)
    changes.end_time = timeOf(to)
  } else if (block.end_date) {
    const to = new Date(clock(block.end_date, null).getTime() + shift)
    // A timed block without an end can't keep a last day that its new start has passed
    changes.end_date = block.start_time ? null : dayOf(to)
  }
  return changes
}

/**
 * What to save so a sub-block moves along when its parent is dragged. A repeating one follows
 * the choice made for the parent where it can, and otherwise moves just the one instance.
 * Within its day it stays there, at the latest a quarter hour before midnight
 */
export function followDrag(child: Placement, change: Change, scope: Scope): Action {
  const moved = change.moved ?? 0
  const days = change.days ?? 0
  if (!child.slot) {
    const from = new Date(child.from.getTime() + (days * dayMinutes + moved) * minute)
    return { kind: 'block', id: child.block.id, changes: oneTime(child.block, from) }
  }
  const [hours, minutes] = timeOf(child.from).split(':').map(Number)
  const current = hours! * 60 + minutes!
  const start = Math.min(dayMinutes - step, Math.max(0, current + moved))
  const own: Change = { start, moved: start - current, ...(days ? { days } : {}) }
  const fits = !child.slot.added && scopesFor(child, own).scopes.includes(scope)
  return planChange(child, own, fits ? scope : 'one')
}

/** The first day from `day` on that a repeating block falls on. Null when it has ended */
export function nextDayOf(block: Block, day: string) {
  if (!block.start_date || !block.recurrence_rule) return null
  const rule = new RRule({
    ...RRule.parseString(block.recurrence_rule),
    dtstart: clock(block.start_date, block.start_time),
    until: block.repeat_until ? clock(block.repeat_until, '23:59') : null,
  })
  const next = rule.after(clock(day, null), true)
  return next ? dayOf(next) : null
}

/** The start and end of a block as saved, or null without a date */
function span(block: Block, defaultDuration: number) {
  if (!block.start_date) return null
  const from = clock(block.start_date, block.start_time).getTime()
  if (!block.start_time) {
    const last = clock(block.end_date ?? block.start_date, null).getTime()
    return { from, to: last + (dayMinutes - 1) * minute, timed: false }
  }
  const to = block.end_time
    ? clock(block.end_date ?? block.start_date, block.end_time).getTime()
    : from + defaultDuration * minute
  return { from, to, timed: true }
}

/** The same times on one day, to compare blocks that repeat */
function timeOfDay(block: Block, defaultDuration: number) {
  const whole = span(block, defaultDuration)
  if (!whole?.timed) return null
  const from = whole.from - clock(block.start_date!, null).getTime()
  return { from, to: from + (whole.to - whole.from) }
}

/**
 * What to save for sub-blocks when their parent is given new dates or times in the form.
 * Those within its hours shift with it. Taking its date away takes theirs too
 */
export function followForm(
  before: Block,
  after: BlockInput,
  subBlocks: Block[],
  defaultDuration: number,
): Action[] {
  const parent = span(before, defaultDuration)
  if (!parent) return []
  const inside = descendantsOf(subBlocks, before.id)
  const postponed = !after.startDate

  /** Minutes the parent moved. Times only count when it had them and still does */
  let moved = 0
  if (!postponed) {
    const withTimes = Boolean(before.start_time && after.startTime)
    const next = clock(after.startDate!, withTimes ? after.startTime : null).getTime()
    const last = clock(before.start_date!, withTimes ? before.start_time : null).getTime()
    moved = (next - last) / minute
    if (moved === 0) return []
  }
  const shifted = (block: Block) => {
    const from = clock(block.start_date!, block.start_time).getTime()
    return new Date(from + moved * minute)
  }

  const repeats = before.recurrence_kind === 'schedule'
  return inside.flatMap((child): Action[] => {
    if (!repeats && child.recurrence_kind === 'none') {
      const own = span(child, defaultDuration)
      // Within its hours: timed inside timed, or any day of a parent without times
      if (!own || own.from < parent.from || own.to > parent.to) return []
      if (parent.timed && !own.timed) return []
      const changes = postponed
        ? { start_date: null, end_date: null }
        : oneTime(child, shifted(child))
      return [{ kind: 'block', id: child.id, changes }]
    }
    if (postponed || child.recurrence_kind !== 'schedule') return []

    if (repeats) {
      const outer = timeOfDay(before, defaultDuration)
      const own = timeOfDay(child, defaultDuration)
      if (!outer || !own || own.from < outer.from || own.to > outer.to) return []
      return [{ kind: 'block', id: child.id, changes: oneTime(child, shifted(child)) }]
    }

    // A one-time parent takes along the day of a repeating sub-block, if it stays on that day
    return placementsOnDay(child, before.start_date!, defaultDuration)
      .filter((item) => item.slot && item.kind === 'timed')
      .filter((item) => item.from.getTime() >= parent.from && endOf(item) <= parent.to)
      .flatMap((item): Action[] => {
        const from = new Date(item.from.getTime() + moved * minute)
        if (dayOf(from) !== item.slot!.on) return []
        return [
          {
            kind: 'occurrence',
            id: child.id,
            slot: { on: item.slot!.on, at: item.slot!.at },
            changes: {
              start_time: timeOf(from),
              duration_minutes: item.hasEnd ? item.length : null,
            },
          },
        ]
      })
  })
}
