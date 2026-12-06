import { childrenOf, maxDepth } from '@/blocks/family'
import type { BlockDialogState } from '@/calendar/BlockDialog'
import { blocks, type Block } from '@/data/blocks'
import { inputOf } from './input'

/**
 * A block as the start of a copy: what is set up carries over. Its status, rating and
 * history don't. A habit with no set schedule would begin with a record on its old date,
 * so it begins without dates
 */
export function copyOf(block: Block): Block {
  const unscheduled = Boolean(block.habit_direction) && block.recurrence_kind === 'general'
  return {
    ...block,
    status: null,
    rating: null,
    rating_of: null,
    rating_note: '',
    occurrences: [],
    ...(unscheduled ? { start_date: null, end_date: null } : {}),
  }
}

/** The dialog for a new block that starts as a copy of another */
export function copyState(source: Block, withSubBlocks: boolean): BlockDialogState {
  return { mode: 'new', startAt: '', copy: { source, withSubBlocks } }
}

/** Copies the blocks inside a block into another, with what is inside them. */
export async function copySubBlocks(from: string, into: string, depth = 1) {
  if (depth >= maxDepth) return
  const all = await blocks.listSubBlocks(new Date().toISOString().slice(0, 10))
  for (const child of childrenOf(all, from)) {
    const copy = copyOf(child)
    const id = await blocks.create(inputOf(copy), into, {
      parent_day: child.parent_day,
      follows_parent: child.follows_parent,
    })
    if (id) await copySubBlocks(child.id, id, depth + 1)
  }
}
