import { childrenOf, maxDepth } from '@/blocks/family'
import { placementsOnDay } from '@/calendar/occurrences'
import { blocks, type Block } from '@/data/blocks'
import { getSettings } from '@/data/settings'
import { types } from '@/data/templates'
import { dueOn, habitTypeOf, meetsRule, progressWindow, standing } from './habit'
import { countsRecords, markDone } from './records'

/** Marks a block completed on a day, or takes that back. Skipped and cancelled stay as they are */
export async function setDone(block: Block, day: string, done: boolean) {
  if (countsRecords(block)) {
    await markDone(block, day, done)
    return
  }
  const from = done ? null : 'completed'
  const to = done ? ('completed' as const) : null
  if (block.recurrence_kind === 'none') {
    if (block.status === from) await blocks.patch(block.id, { status: to })
    return
  }
  for (const { slot, status } of placementsOnDay(block, day, 30)) {
    if (slot && status === from) {
      await blocks.saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status: to })
    }
  }
}

/**
 * After a sub-habit changes on a day, completes its parent habit when the parent's rule is
 * met, and takes the completion back when it no longer is. Then the parent's parent
 */
export async function syncParents(parentId: string | null, day: string, depth = 1) {
  if (!parentId || depth >= maxDepth) return
  const habitType = habitTypeOf(await types.list())
  if (!habitType) return
  const parent = await blocks.get(parentId, day)
  if (parent.type_id !== habitType) return

  const { weekStartsOn } = await getSettings()
  const window = progressWindow(day, day, weekStartsOn)
  const [subBlocks, progress] = await Promise.all([
    blocks.listSubBlocks(day),
    blocks.listProgress(window.first, window.last),
  ])
  const children = childrenOf(subBlocks, parent.id)
    .filter((child) => child.type_id === habitType && dueOn(child, day, progress))
    .map((child) => standing(child, day, progress, habitType, weekStartsOn))

  const met = meetsRule(parent.parent_rule, children)
  if (met === null) return
  await setDone(parent, day, met)
  await syncParents(parent.parent_id, day, depth + 1)
}
