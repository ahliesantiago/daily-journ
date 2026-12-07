import { descendantsOf } from '@/blocks/family'
import { changesIn, seriesInput, type Edit } from '@/calendar/editDay'
import { saveForm, splitChildren, syncFollowers } from '@/calendar/moveFamily'
import { nextDayOf } from '@/calendar/follow'
import { blocks, type Block } from '@/data/blocks'
import { getSettings } from '@/data/settings'
import { periodRange } from './habit'

/**
 * A habit changed from a date onward is saved in parts: how it was, and how it is from then.
 * Records stay with the part their day is in, so earlier ones are never rewritten
 */

/** Habits that are used again. A sub-habit of one day of its parent is not one */
export const isReusable = (block: Block) =>
  Boolean(block.habit_direction) && block.recurrence_kind !== 'none'

export const habitIdOf = (block: Block) => block.habit_id ?? block.id

const covers = (part: Block, day: string) =>
  (!part.start_date || part.start_date <= day) && (!part.repeat_until || part.repeat_until >= day)

/** Whether there is a past, or anything recorded, that a change to everything would rewrite */
export async function hasHistory(block: Block, today: string) {
  const parts = await blocks.versions(habitIdOf(block))
  if (parts.length > 1) return true
  const daily =
    block.recurrence_kind === 'schedule' ||
    (block.recurrence_kind === 'per_period' && block.period === 'day')
  if (daily && block.start_date && block.start_date < today) return true
  return blocks.hasRecords([block.id])
}

/**
 * The day to split at, for changes from a day onward. A weekly or monthly goal changes from
 * the start of that week or month, so its count stays whole. A schedule that keeps its
 * repeat changes from the next day it falls on, so its rhythm stays
 */
export async function splitDay(part: Block, from: string, newRepeat: boolean) {
  if (part.recurrence_kind === 'per_period' && part.period !== 'day') {
    const { weekStartsOn } = await getSettings()
    return periodRange(part.period as 'week' | 'month', from, weekStartsOn).first
  }
  if (part.recurrence_kind === 'schedule' && !newRepeat) return nextDayOf(part, from) ?? from
  return from
}

/** One part with the changes made in the form. Only the last part's end can be changed */
function changed(part: Block, edit: Edit) {
  const next = seriesInput(part, edit)
  if (part.replaced_by) next.repeatUntil = part.repeat_until
  return next
}

/** Gives other parts of a habit the same changes. With `after`, only those starting later */
export async function changeOtherParts(
  habitId: string,
  saved: string,
  edit: Edit,
  after: string | null,
  defaultDuration: number,
  today: string,
) {
  const dateless = {
    before: edit.before,
    after: { ...edit.after, startDate: edit.before.startDate },
  }
  for (const part of await blocks.versions(habitId)) {
    if (part.id === saved) continue
    if (after && !(part.start_date && part.start_date > after)) continue
    await saveForm(part, changed(part, dateless), defaultDuration, today)
  }
}

/**
 * Saves a habit edited as a whole, not from one of its days: all of it, or from a day
 * onward when `from` is given
 */
export async function saveHabit(
  block: Block,
  edit: Edit,
  from: string | null,
  defaultDuration: number,
  today: string,
) {
  const changes = changesIn(edit)
  const habitId = habitIdOf(block)
  let parts = await blocks.versions(habitId)

  if (!from) {
    for (const part of parts) {
      const next = changed(part, edit)
      // Without history there is one part, and its dates can simply change
      if (changes.date && parts.length === 1) {
        next.startDate = edit.after.startDate
        next.endDate = edit.after.endDate
      }
      await saveForm(part, next, defaultDuration, today)
    }
    return
  }

  const current = parts.find((part) => covers(part, from))
  let day = from
  if (current) {
    day = await splitDay(current, from, changes.repeat)
    if (!(current.start_date && current.start_date >= day)) {
      const subBlocks = await blocks.listSubBlocks(day)
      const part = await blocks.splitSeries(current.id, day)
      if (part !== current.id && descendantsOf(subBlocks, current.id).length) {
        await splitChildren(current.id, part, day, subBlocks)
      }
      parts = await blocks.versions(habitId)
    }
  }
  if (changes.date && edit.after.startDate && edit.after.startDate < day) {
    throw new Error('The new start is before the date the changes apply from')
  }

  const later = parts.filter((part) => part.start_date && part.start_date >= day)
  // A habit that has ended takes the changes in its last part
  const targets = later.length ? later : parts.slice(-1)
  for (const [index, part] of targets.entries()) {
    const next = changed(part, edit)
    if (changes.date && index === 0) {
      next.startDate = edit.after.startDate
      next.endDate = edit.after.endDate
    }
    await saveForm(part, next, defaultDuration, today)
  }
}

/**
 * Moves where a repeating block begins. Later, the days before no longer count. Saved days
 * and amounts before the new start stay as history, or go when `remove` is set
 */
export async function moveStart(
  block: Block,
  start: string,
  end: string,
  remove: boolean,
  today: string,
) {
  if (block.habit_id) {
    const parts = await blocks.versions(block.habit_id)
    if (
      parts.some(
        (part) => part.id !== block.id && (part.start_date ?? '') < (block.start_date ?? ''),
      )
    ) {
      throw new Error(
        'This habit was changed from a date onward, so its start can only be changed from its first part.',
      )
    }
  }
  if (start && block.repeat_until && block.repeat_until < start) {
    throw new Error('The new start is after the day this block stops repeating')
  }
  if (remove && start) await blocks.clearBefore(block.id, start)
  await blocks.patch(block.id, { start_date: start || null, end_date: start ? end || null : null })
  if (start) await syncFollowers(block.id, start)
  else await syncFollowers(block.id, today)
}

/**
 * Saves a repeating block that isn't a habit, edited as a whole: all of it, or from a day
 * onward, which splits it there and gives the later part the changes
 */
export async function saveFromDate(
  block: Block,
  edit: Edit,
  from: string | null,
  defaultDuration: number,
  today: string,
) {
  if (!from) return saveForm(block, edit.after, defaultDuration, today)

  const changes = changesIn(edit)
  const day = await splitDay(block, from, changes.repeat)
  if (block.repeat_until && block.repeat_until < day) {
    throw new Error('This block stops repeating before that date')
  }
  let target = block
  if (!(block.start_date && block.start_date >= day)) {
    const subBlocks = await blocks.listSubBlocks(day)
    const part = await blocks.splitSeries(block.id, day)
    if (part !== block.id) {
      if (descendantsOf(subBlocks, block.id).length) {
        await splitChildren(block.id, part, day, subBlocks)
      }
      target = await blocks.get(part, day)
    }
  }
  if (changes.date && edit.after.startDate && edit.after.startDate < day) {
    throw new Error('The new start is before the date the changes apply from')
  }
  const next = seriesInput(target, edit)
  if (changes.date) {
    next.startDate = edit.after.startDate
    next.endDate = edit.after.endDate
  }
  await saveForm(target, next, defaultDuration, today)
}

/** Deletes a block. A habit goes with all its parts, and maybe what is inside them */
export async function removeWhole(block: Block, withSubBlocks = false) {
  if (!block.habit_id) {
    return withSubBlocks ? blocks.removeTree(block.id) : blocks.remove(block.id)
  }
  if (!withSubBlocks) return blocks.removeHabit(block.habit_id)
  for (const part of await blocks.versions(block.habit_id)) await blocks.removeTree(part.id)
}
