import { blocks, type Block } from '@/data/blocks'
import { noCategory, type GroupBy } from './grouping'
import type { TemplateLists } from './useTemplateLists'

const isHabitType = (lists: TemplateLists, id: string) =>
  lists.types.some((type) => type.id === id && type.is_default && type.name === 'Habits')

/** Every part of a habit changed from a date onward is one habit, so they all move */
async function partsOf(block: Block) {
  return block.habit_id ? blocks.versions(block.habit_id) : [block]
}

/**
 * Moves a block from one group to another, which changes the field the groups are made of.
 * Throws a message to show when that can't be done this way
 */
export async function moveBlock(
  block: Block,
  by: GroupBy,
  from: string,
  to: string,
  lists: TemplateLists,
) {
  if (from === to) return
  if (by === 'priority') {
    for (const part of await partsOf(block)) await blocks.patch(part.id, { priority_id: to })
    return
  }
  if (by === 'type') {
    // A habit is set up differently from other blocks, so its type is changed in its form
    if (isHabitType(lists, from) !== isHabitType(lists, to)) {
      throw new Error(
        'Change a habit’s type in the block’s own form, since habits are set up differently.',
      )
    }
    for (const part of await partsOf(block)) await blocks.patch(part.id, { type_id: to })
    return
  }
  if (by === 'category') {
    const next = block.category_ids.filter((id) => id !== from)
    if (to !== noCategory && !next.includes(to)) next.push(to)
    for (const part of await partsOf(block)) await blocks.setCategories(part.id, next)
  }
}
