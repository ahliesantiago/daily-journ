import { childrenOf, maxDepth } from '@/blocks/family'
import { inputOf, repeatKey } from '@/blocks/input'
import type { BlockInput } from '@/blocks/schemas'
import { changeOtherParts, habitIdOf, isReusable, removeWhole, splitDay } from '@/habits/versions'
import { reminderColumns } from '@/blocks/reminder'
import { blocks, type Block, type DayOverrides, type OccurrenceChanges } from '@/data/blocks'
import type { Change, Scope } from './changes'
import { addDays } from './dates'
import { daysBetween, instanceBlock, overridesOf, seriesOf } from './dayDetails'
import { carried, followDrag } from './follow'
import { apply, saveForm, splitChildren, syncFollowers } from './moveFamily'
import { placementsOnDay, type Placement } from './occurrences'
import { scopesFor, seriesShift, type Choices } from './shift'

/** Changing, deleting and detaching days of a repeating block, from one of them */

/** The form as it opened on a day, and as it was saved */
export interface Edit {
  before: BlockInput
  after: BlockInput
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sorted = (list: string[]) => [...list].sort()

const details = [
  'title',
  'typeId',
  'description',
  'priorityId',
  'habitDirection',
  'completion',
  'askRating',
  'ratingScaleId',
  'icon',
  'tagIds',
  'categoryIds',
  'goalIds',
] as const

/** Details that are lists, compared whatever their order */
const listed = (key: Detail): key is 'tagIds' | 'categoryIds' | 'goalIds' =>
  key === 'tagIds' || key === 'categoryIds' || key === 'goalIds'
type Detail = (typeof details)[number]

const span = (input: BlockInput) =>
  input.startDate && input.endDate ? daysBetween(input.startDate, input.endDate) : 0

/** What was changed in the form */
export function changesIn({ before, after }: Edit) {
  const value = (input: BlockInput, key: Detail) => (listed(key) ? sorted(input[key]) : input[key])
  const changed = details.filter((key) => !same(value(before, key), value(after, key)))
  const time =
    before.startTime !== after.startTime ||
    before.endTime !== after.endTime ||
    span(before) !== span(after) ||
    Boolean(before.endDate) !== Boolean(after.endDate)
  const days =
    before.startDate && after.startDate ? daysBetween(before.startDate, after.startDate) : 0
  const date = before.startDate !== after.startDate
  const repeat = repeatKey(before) !== repeatKey(after)
  // Shared by every day, like how it repeats
  const reminder = !same(before.reminder, after.reminder)
  return {
    details: changed,
    time,
    date,
    days,
    repeat,
    reminder,
    any: changed.length > 0 || time || date || repeat || reminder,
  }
}

const keptPast = 'Time, schedule and goal changes can’t rewrite past days.'

/** Which repeats the changes made on one day can be saved to */
export function editScopes(placement: Placement, edit: Edit): Choices {
  const slot = placement.slot!
  const series = seriesOf(placement)
  const changes = changesIn(edit)
  const habit = isReusable(series)
  // A habit's records can be split at any day. Other days added by hand can't
  const canSplit = !slot.hourly && (habit || (!slot.added && series.start_date !== null))
  const rewrites =
    changes.time || changes.date || changes.repeat || changes.details.includes('completion')
  // A habit's past stays as it was
  const all: Scope[] = habit && rewrites && canSplit ? [] : ['all']
  const wider: Scope[] = [...(canSplit ? (['future'] as const) : []), ...all]
  const why = all.length ? {} : { reason: keptPast }

  if (changes.repeat) {
    return { scopes: wider, reason: 'How it repeats is shared, so it can’t change for one day.' }
  }
  const moved = changes.time || changes.date
  if (moved && (slot.added || series.recurrence_kind !== 'schedule')) {
    // A habit's new time can still become its usual one from this day
    if (habit && canSplit && !changes.date) return { scopes: ['one', 'future'], reason: keptPast }
    return { scopes: ['one'], reason: 'This block has no set times, so these are this day’s own.' }
  }
  if (changes.date) {
    if (!edit.after.startDate) return { scopes: ['one'] }
    const found = scopesFor(placement, { days: changes.days })
    return { ...found, scopes: found.scopes.filter((scope) => scope !== 'future' || canSplit) }
  }
  return { scopes: ['one', ...wider], ...why }
}

/** The sub-blocks as they fall on a day */
const onDay = (subBlocks: Block[], day: string, defaultDuration: number) =>
  subBlocks.flatMap((block) => placementsOnDay(block, day, defaultDuration))

const timeToMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours! * 60 + minutes!
}

/** The move the changes amount to, for the sub-blocks that go along. Null when none */
function moveOf(placement: Placement, edit: Edit): Change | null {
  const changes = changesIn(edit)
  const { startTime } = edit.after
  const moved =
    startTime && edit.before.startTime
      ? timeToMinutes(startTime) - timeToMinutes(edit.before.startTime)
      : 0
  if (!moved && !changes.days) return null
  return {
    start: startTime ? timeToMinutes(startTime) : placement.startMinutes,
    moved,
    ...(changes.days ? { days: changes.days } : {}),
  }
}

/** What to save so one day has what the form says, and the series stays as it is */
export function dayChanges(placement: Placement, edit: Edit): OccurrenceChanges {
  const series = seriesOf(placement)
  const slot = placement.slot!
  const row = series.occurrences?.find(
    (item) =>
      item.added === Boolean(slot.added) &&
      item.occurs_on === slot.on &&
      item.occurs_at.startsWith(slot.at),
  )
  const own: Record<string, unknown> = { ...overridesOf(row) }
  const changes = changesIn(edit)
  const usual = inputOf(series)
  const { after } = edit

  /** Keeps a detail only while it differs from the series */
  const keep = (columns: DayOverrides, differs: boolean) => {
    for (const [column, value] of Object.entries(columns)) {
      if (differs) own[column] = value
      else delete own[column]
    }
  }
  for (const key of changes.details) {
    const differs = listed(key)
      ? !same(sorted(after[key]), sorted(usual[key]))
      : !same(after[key], usual[key])
    if (key === 'title') keep({ title: after.title }, differs)
    if (key === 'typeId') keep({ type_id: after.typeId }, differs)
    if (key === 'description') keep({ description: after.description }, differs)
    if (key === 'priorityId') keep({ priority_id: after.priorityId }, differs)
    if (key === 'habitDirection') keep({ habit_direction: after.habitDirection }, differs)
    if (key === 'tagIds') keep({ tag_ids: after.tagIds }, differs)
    if (key === 'askRating') keep({ ask_rating: after.askRating }, differs)
    if (key === 'ratingScaleId') keep({ rating_scale_id: after.ratingScaleId }, differs)
    if (key === 'icon') keep({ icon: after.icon }, differs)
    if (key === 'categoryIds') keep({ category_ids: after.categoryIds }, differs)
    if (key === 'completion') {
      const goal = after.completion.kind === 'goal' ? after.completion : null
      keep(
        {
          completion_kind: after.completion.kind,
          goal_amount: goal?.amount ?? null,
          goal_unit: goal?.unit ?? null,
        },
        differs,
      )
    }
  }

  const saved: OccurrenceChanges = {}
  if (changes.date) {
    if (!after.startDate) throw new Error('A day of a repeating block needs a date')
    saved.moved_to = after.startDate === slot.on ? null : after.startDate
  }
  if (changes.time) {
    delete own.no_time
    delete own.days
    if (after.startTime) {
      saved.start_time = after.startTime
      saved.duration_minutes = after.endTime
        ? span(after) * 24 * 60 + timeToMinutes(after.endTime) - timeToMinutes(after.startTime)
        : null
    } else {
      saved.start_time = null
      saved.duration_minutes = null
      if (series.start_time) own.no_time = true
      if (span(after) !== (series.start_time ? 0 : span(usual))) own.days = span(after)
    }
  }
  saved.overrides = Object.keys(own).length ? (own as OccurrenceChanges['overrides']) : null
  return saved
}

/** The series with the changes made on one of its days */
export function seriesInput(series: Block, edit: Edit): BlockInput {
  const base = inputOf(series)
  const changes = changesIn(edit)
  const { after } = edit
  const next: BlockInput = { ...base }
  for (const key of changes.details) Object.assign(next, { [key]: after[key] })
  if (changes.repeat) {
    next.recurrence = after.recurrence
    next.repeatUntil = after.repeatUntil
  }
  if (changes.reminder) next.reminder = after.reminder
  if (changes.time) {
    next.startTime = after.startTime
    next.endTime = after.endTime
    next.endDate = base.startDate && after.endDate ? addDays(base.startDate, span(after)) : null
  }
  // With a new way of repeating, the series simply starts that much later
  if (changes.repeat && changes.days && base.startDate) {
    next.startDate = addDays(base.startDate, changes.days)
    if (next.endDate) next.endDate = addDays(next.endDate, changes.days)
  }
  return next
}

/** Saves the form opened on one day of a repeating block, as far as chosen */
export async function saveRepeat(
  placement: Placement,
  edit: Edit,
  scope: Scope,
  defaultDuration: number,
) {
  const slot = placement.slot!
  let series = seriesOf(placement)
  const subBlocks = await blocks.listSubBlocks(slot.on)
  const followers = carried(placement, onDay(subBlocks, slot.on, defaultDuration), subBlocks)
  const move = moveOf(placement, edit)

  if (scope === 'one') {
    await blocks.saveOccurrence(
      series.id,
      { on: slot.on, at: slot.at },
      dayChanges(placement, edit),
    )
    // Links to Goals & Projects are for the whole series, never one day. So are reminders
    if (changesIn(edit).details.includes('goalIds')) {
      await blocks.setGoals(series.id, edit.after.goalIds)
    }
    if (changesIn(edit).reminder) await blocks.patch(series.id, reminderColumns(edit.after))
    if (move) for (const child of followers) await apply(followDrag(child, move, 'one'))
    return
  }

  const changes = changesIn(edit)
  const habit = isReusable(series)
  const habitId = habitIdOf(series)
  if (scope === 'future') {
    const from = habit ? await splitDay(series, slot.on, changes.repeat) : slot.on
    const part = await blocks.splitSeries(series.id, from)
    // The first day of a series splits nothing
    if (part !== series.id) {
      await splitChildren(series.id, part, from, subBlocks)
      series = await blocks.get(part, slot.on)
    }
  }
  const next = seriesInput(series, edit)
  // A habit's earlier part ends where the next one starts
  if (series.replaced_by) next.repeatUntil = series.repeat_until
  await saveForm(series, next, defaultDuration, slot.on)
  if (habit) {
    const after = scope === 'future' ? slot.on : null
    await changeOtherParts(habitId, series.id, edit, after, defaultDuration, slot.on)
  }
  // A record added by hand has a time of its own, so it is given the new one too
  if (slot.added && changes.time) {
    const { start_time, duration_minutes } = dayChanges(placement, edit)
    await blocks.saveOccurrence(
      series.id,
      { on: slot.on, at: slot.at },
      { start_time, duration_minutes },
    )
  }

  if (changes.date && !changes.repeat) {
    const retimed = { ...series, start_time: next.startTime, recurrence_kind: 'schedule' }
    await blocks.shiftSeries(series.id, null, seriesShift(retimed, slot.on, changes.days))
    for (const child of followers) {
      const days = { start: child.startMinutes, moved: 0, days: changes.days }
      await apply(followDrag(child, days, 'all'))
    }
  }
  if (changes.date) await syncFollowers(series.id, slot.on)
}

/** The sub-blocks that belong only to one day of their parent, or to days from it on */
export function daysOwn(subBlocks: Block[], parentId: string, day: string, onward: boolean) {
  return childrenOf(subBlocks, parentId).filter((child) => {
    if (child.recurrence_kind !== 'none') return false
    const own = child.parent_day ?? child.start_date
    return own !== null && (onward ? own >= day : own === day)
  })
}

async function dropOwn(children: Block[], withSubBlocks: boolean) {
  for (const child of children) {
    if (withSubBlocks) await blocks.removeTree(child.id)
    else await blocks.patch(child.id, { parent_id: null, parent_day: null })
  }
}

/**
 * Deletes one day of a repeating block, or that day and all after it. Sub-blocks on every
 * day go the same way. Those of the days alone are deleted too, or kept as ordinary blocks
 */
export async function deleteDays(
  placement: Placement,
  scope: 'one' | 'future',
  withSubBlocks: boolean,
) {
  const series = seriesOf(placement)
  const slot = placement.slot!
  const subBlocks = await blocks.listSubBlocks(slot.on)

  // Nothing is before the first day, so the whole series goes
  if (scope === 'future' && series.start_date && slot.on <= series.start_date) {
    // For a habit changed along the way, the earlier parts stay
    const earlier = series.habit_id && series.habit_id !== series.id
    if (!earlier) return removeWhole(series, withSubBlocks)
    return withSubBlocks ? blocks.removeTree(series.id) : blocks.remove(series.id)
  }

  async function drop(block: Block, depth: number) {
    if (scope === 'one') await blocks.removeDay(block.id, { on: slot.on, at: slot.at })
    else {
      await blocks.patch(block.id, { repeat_until: addDays(slot.on, -1) })
      await blocks.clearDays(block.id, slot.on)
    }
    if (depth >= maxDepth) return
    for (const child of childrenOf(subBlocks, block.id)) {
      if (child.follows_parent) await drop(child, depth + 1)
    }
  }

  await dropOwn(daysOwn(subBlocks, series.id, slot.on, scope === 'future'), withSubBlocks)
  // The parts a habit would carry on with go too
  if (scope === 'future' && series.habit_id) {
    for (const part of await blocks.versions(series.habit_id)) {
      if (part.start_date && part.start_date > slot.on) await blocks.remove(part.id)
    }
  }
  await drop(series, 1)
}

/** Makes one day of a repeating block into a block of its own */
export function detachDay(placement: Placement) {
  const series = seriesOf(placement)
  const own = instanceBlock(placement)
  return blocks.detachDay(series.id, placement.slot!, {
    start_date: own.start_date,
    end_date: own.end_date,
    start_time: own.start_time,
    end_time: own.end_time,
    time_zone: own.start_time
      ? (series.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
      : null,
  })
}

/** Takes a day's own changes away. A day added by hand keeps when it is */
export function resetDay(placement: Placement) {
  const slot = placement.slot!
  return blocks.saveOccurrence(
    seriesOf(placement).id,
    { on: slot.on, at: slot.at },
    slot.added
      ? { overrides: null }
      : { overrides: null, start_time: null, duration_minutes: null, moved_to: null },
  )
}
