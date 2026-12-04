import { childrenOf, descendantsOf, maxDepth } from '@/blocks/family'
import type { BlockInput } from '@/blocks/schemas'
import { blocks, type Block } from '@/data/blocks'
import { planChange, type Action, type Change, type Scope } from './changes'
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
async function splitChildren(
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
    if (child.recurrence_kind === 'schedule') {
      const next = nextDayOf(child, fromDay)
      if (!next) continue
      id = await blocks.splitSeries(child.id, next)
    } else if (!child.start_date || child.start_date < fromDay) continue
    await blocks.patch(id, { parent_id: newParent })
    renamed.set(child.id, id)
    if (id !== child.id) {
      const below = await splitChildren(child.id, id, fromDay, subBlocks, depth + 1)
      below.forEach((value, key) => renamed.set(key, value))
    }
  }
  return renamed
}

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
  if (descendantsOf(subBlocks, before.id).length === 0) return
  for (const action of followForm(before, values, subBlocks, defaultDuration)) await apply(action)
}

/** Takes a block's date away, along with those of the sub-blocks within its hours */
export async function savePostpone(before: Block, defaultDuration: number) {
  const subBlocks = await blocks.listSubBlocks(before.start_date!)
  await blocks.patch(before.id, { start_date: null, end_date: null })
  const gone = { startDate: null, startTime: before.start_time } as BlockInput
  for (const action of followForm(before, gone, subBlocks, defaultDuration)) await apply(action)
}
