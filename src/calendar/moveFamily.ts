import { childrenOf, descendantsOf, maxDepth } from '@/blocks/family'
import { inputOf, repeatKey } from '@/blocks/input'
import type { BlockInput } from '@/blocks/schemas'
import { blocks, type Block } from '@/data/blocks'
import { planChange, type Action, type Change, type Scope } from './changes'
import { addDays } from './dates'
import { daysBetween } from './dayDetails'
import { followDrag, followForm, nextDayOf } from './follow'
import type { Placement } from './occurrences'

/** Saving changes to a block together with the sub-blocks that go with it */

export async function apply(action: Action): Promise<unknown> {
  switch (action.kind) {
    case 'block':
      return blocks.patch(action.id, action.changes)
    case 'occurrence':
      return blocks.saveOccurrence(action.id, action.slot, action.changes)
    case 'series':
      return blocks.changeSeries(action.id, action.fromDay, action.changes)
    case 'shift': {
      const part = await blocks.shiftSeries(action.id, action.fromDay, action.shift)
      if (action.changes.time) await blocks.changeSeries(part, null, action.changes)
      return part
    }
  }
}

/**
 * Splits a family at a day: sub-blocks from that day on go to the new part of their parent.
 * Repeating ones are split too. Gives the new id of each block that changed
 */
export async function splitChildren(
  oldParent: string,
  newParent: string,
  fromDay: string,
  subBlocks: Block[],
  depth = 1,
): Promise<Map<string, string>> {
  const renamed = new Map<string, string>()
  if (depth >= maxDepth) return renamed
  for (const child of childrenOf(subBlocks, oldParent)) {
    let id = child.id
    if (child.recurrence_kind !== 'none') {
      // A schedule needs a start to be split. Other repeats may never have had one
      if (child.recurrence_kind === 'schedule' && !child.start_date) continue
      const ended = child.repeat_until && child.repeat_until < fromDay
      const next =
        child.recurrence_kind === 'schedule' ? nextDayOf(child, fromDay) : ended ? null : fromDay
      if (!next) continue
      id = await blocks.splitSeries(child.id, next)
    } else {
      const day = child.parent_day ?? child.start_date
      if (!day || day < fromDay) continue
    }
    await blocks.patch(id, { parent_id: newParent })
    renamed.set(child.id, id)
    if (id !== child.id) {
      const below = await splitChildren(child.id, id, fromDay, subBlocks, depth + 1)
      below.forEach((value, key) => renamed.set(key, value))
    }
  }
  return renamed
}

/**
 * Gives the sub-blocks on every day of a block its way of repeating, after that changed.
 * A block that no longer repeats leaves them as one-time blocks
 */
export async function syncFollowers(parentId: string, day: string, depth = 1) {
  if (depth >= maxDepth) return
  const subBlocks = await blocks.listSubBlocks(day)
  const followers = childrenOf(subBlocks, parentId).filter((child) => child.follows_parent)
  if (followers.length === 0) return
  const parent = await blocks.get(parentId, day)
  const once = parent.recurrence_kind === 'none'

  for (const child of followers) {
    const start = parent.start_date ?? child.start_date
    const span =
      child.start_date && child.end_date ? daysBetween(child.start_date, child.end_date) : null
    await blocks.patch(child.id, {
      recurrence_kind: parent.recurrence_kind,
      recurrence_rule: parent.recurrence_rule,
      times_per_period: parent.times_per_period,
      period: parent.period,
      frequency_id: parent.frequency_id,
      repeat_until: parent.repeat_until,
      start_date: start,
      end_date: start && span !== null ? addDays(start, span) : null,
      ...(once ? { follows_parent: false } : {}),
    })
    await syncFollowers(child.id, day, depth + 1)
  }
}

const hasFollowers = (id: string, subBlocks: Block[]) =>
  childrenOf(subBlocks, id).some((child) => child.follows_parent)

/** Saves a drag, taking along the sub-blocks that were inside the block */
export async function saveDrag({
  placement,
  change,
  scope,
  followers,
  subBlocks,
}: {
  placement: Placement
  change: Change
  scope: Scope
  /** The sub-blocks inside it on the day. A new column or length doesn't move them */
  followers: Placement[]
  subBlocks: Block[]
}) {
  const moving = change.moved || change.days ? followers : []
  // A one-time parent is a single day, so only that day of a repeating sub-block goes with it
  const childScope = placement.slot ? scope : 'one'

  if (scope !== 'future' || !placement.slot) {
    await apply(planChange(placement, change, scope))
    for (const child of moving) await apply(followDrag(child, change, childScope))
    // Moving a whole series to other days changes how it repeats
    const { id } = placement.block
    if (change.days && placement.slot && scope === 'all' && hasFollowers(id, subBlocks)) {
      await syncFollowers(id, placement.slot.on)
    }
    return
  }

  const { block, slot } = placement
  const part = await blocks.splitSeries(block.id, slot.on)
  // The first day of a series splits nothing, so its sub-blocks are already in place
  const renamed =
    part === block.id
      ? new Map<string, string>()
      : await splitChildren(block.id, part, slot.on, subBlocks)
  await apply(planChange({ ...placement, block: { ...block, id: part } }, change, 'all'))
  for (const child of moving) {
    const id = renamed.get(child.block.id) ?? child.block.id
    await apply(followDrag({ ...child, block: { ...child.block, id } }, change, 'all'))
  }
  if (change.days && hasFollowers(block.id, subBlocks)) await syncFollowers(part, slot.on)
}

/** Saves the form of an existing block, and moves the sub-blocks within its hours along */
export async function saveForm(
  before: Block,
  values: BlockInput,
  defaultDuration: number,
  today: string,
) {
  // Read before saving, as they were around the block's old day
  const subBlocks = await blocks.listSubBlocks(before.start_date ?? today)
  await blocks.update(before.id, values)
  const repeatsAnew = repeatKey(inputOf(before)) !== repeatKey(values)
  // A sub-block given its own way of repeating no longer takes its parent's
  if (repeatsAnew && before.follows_parent) {
    await blocks.patch(before.id, { follows_parent: false })
  }
  if (descendantsOf(subBlocks, before.id).length === 0) return
  for (const action of followForm(before, values, subBlocks, defaultDuration)) await apply(action)
  if (repeatsAnew && hasFollowers(before.id, subBlocks)) await syncFollowers(before.id, today)
}

/** Takes a block's date away, along with those of the sub-blocks within its hours */
export async function savePostpone(before: Block, defaultDuration: number) {
  const subBlocks = await blocks.listSubBlocks(before.start_date!)
  await blocks.patch(before.id, { start_date: null, end_date: null })
  const gone = { startDate: null, startTime: before.start_time } as BlockInput
  for (const action of followForm(before, gone, subBlocks, defaultDuration)) await apply(action)
}
