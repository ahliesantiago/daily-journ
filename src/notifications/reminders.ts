import type { Block } from '@/data/blocks'
import { addDays, daysBetween, daysFrom, formatMinutes, mediumDay } from '@/calendar/dates'
import { clock, dayOf, placementsOnDay, type Placement } from '@/calendar/occurrences'

/** Reminders are planned this far ahead. The app plans again each time it's opened */
export const planDays = 14

/** How far before its block a reminder can come, in days. Blocks this far past the plan count */
const longestLead = 14

/** The most reminders planned at once, the soonest first */
const most = 500

const minute = 60_000

/** A reminder to save, as the database takes it */
export interface Planned {
  block_id: string
  occurs_on: string | null
  occurs_at: string | null
  title: string
  body: string
  url: string
  send_at: string
  can_complete: boolean
}

/** The days to read blocks for: from yesterday, for blocks still open, to the last a reminder reaches */
export const planRange = (today: string) => ({
  first: addDays(today, -1),
  last: addDays(today, planDays + longestLead),
})

/**
 * The moment a wall-clock time happens in a time zone. Times are worked out on the UTC clock,
 * as the calendar does. Without a zone, or with one the device doesn't know, the device's own
 */
export function instantOf(wall: Date, zone: string | null): Date {
  const local = () =>
    new Date(
      wall.getUTCFullYear(),
      wall.getUTCMonth(),
      wall.getUTCDate(),
      wall.getUTCHours(),
      wall.getUTCMinutes(),
    )
  if (!zone) return local()
  try {
    const format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    })
    /** How far the zone's clock is ahead of UTC at a moment */
    const offset = (at: number) => {
      const part = (type: string) =>
        Number(format.formatToParts(at).find((item) => item.type === type)!.value)
      const shown = Date.UTC(
        part('year'),
        part('month') - 1,
        part('day'),
        part('hour'),
        part('minute'),
      )
      return shown - Math.floor(at / minute) * minute
    }
    const guess = wall.getTime() - offset(wall.getTime())
    // Again from the guess, in case daylight saving changes in between
    return new Date(wall.getTime() - offset(guess))
  } catch {
    return local()
  }
}

/** Which day of a block a placement is, as the database keeps it */
function instanceOf(placement: Placement) {
  const { slot } = placement
  if (!slot) return { on: null, at: null }
  return { on: slot.on, at: slot.at.length === 5 ? `${slot.at}:00` : slot.at }
}

/** The same text the database makes from a block id, day and time, to keep snoozed reminders */
export function openKey(blockId: string, placement: Placement) {
  const { on, at } = instanceOf(placement)
  return on ? `${blockId} ${on} ${at}` : blockId
}

/**
 * Whether the notification's Complete button can finish the block without asking anything,
 * as the app would: no amount, rating or sub-blocks, and not a part of another block's count
 */
export function canComplete(block: Block, all: Block[]) {
  return (
    !block.auto_completes &&
    block.completion_kind === 'simple' &&
    !block.ask_rating &&
    block.habit_direction !== 'negative' &&
    block.recurrence_kind !== 'per_period' &&
    !block.parent_id &&
    !all.some((other) => other.parent_id === block.id)
  )
}

/** Such as "Today", "Tomorrow" or "Fri, Dec 12", from the day the reminder comes */
function dayWord(day: string, from: string) {
  const ahead = daysBetween(from, day)
  if (ahead === 0) return 'Today'
  if (ahead === 1) return 'Tomorrow'
  return mediumDay(day)
}

/** When a placement reminds, on the UTC clock and as the moment it happens. Null for never */
function reminderOf(placement: Placement, leadMinutes: number) {
  const { block } = placement
  if (placement.kind === 'timed') {
    if (block.reminder_off) return null
    const lead = block.remind_before ?? leadMinutes
    const wall = new Date(placement.from.getTime() - lead * minute)
    return { wall, at: instantOf(wall, block.time_zone) }
  }
  if (!block.remind_at) return null
  const wall = clock(dayOf(placement.from), block.remind_at.slice(0, 5))
  return { wall, at: instantOf(wall, null) }
}

/**
 * The reminders of the blocks over the next two weeks, the soonest first, and the days of
 * blocks still open, whose snoozed reminders stay
 */
export function planReminders(
  list: Block[],
  {
    today,
    now,
    leadMinutes,
    defaultDuration,
  }: { today: string; now: Date; leadMinutes: number; defaultDuration: number },
) {
  const { first, last } = planRange(today)
  const end = now.getTime() + planDays * 24 * 60 * minute
  const seen = new Set<string>()
  const planned: Planned[] = []
  const open = new Set<string>()

  for (const day of daysFrom(first, daysBetween(first, last) + 1)) {
    for (const block of list) {
      for (const placement of placementsOnDay(block, day, defaultDuration)) {
        // A block lasting several days is the same one on each
        if (seen.has(placement.key)) continue
        seen.add(placement.key)
        if (placement.status) continue
        open.add(openKey(block.id, placement))

        const reminder = reminderOf(placement, leadMinutes)
        if (!reminder) continue
        const time = reminder.at.getTime()
        if (time <= now.getTime() || time > end) continue

        const own = placement.block
        const starts = dayOf(placement.from)
        const when = dayWord(starts, dayOf(reminder.wall))
        const { on, at } = instanceOf(placement)
        planned.push({
          block_id: block.id,
          occurs_on: on,
          occurs_at: at,
          title: own.title,
          body:
            placement.kind === 'timed'
              ? `${when} at ${formatMinutes(placement.from.getUTCHours() * 60 + placement.from.getUTCMinutes())}`
              : when,
          url: `/calendar?view=daily&date=${starts}&block=${block.id}`,
          send_at: reminder.at.toISOString(),
          can_complete: canComplete(own, list),
        })
      }
    }
  }

  return {
    // The same kind of times, so their text sorts as they do
    planned: planned.sort((a, b) => a.send_at.localeCompare(b.send_at)).slice(0, most),
    open: [...open],
  }
}
