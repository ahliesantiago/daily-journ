import type { Block } from '@/data/blocks'
import type { GroupOrder } from '@/data/settings'
import type { TemplateLists } from './useTemplateLists'

/** What blocks are grouped by in the views of the Blocks page */
export type GroupBy = 'none' | 'priority' | 'type' | 'category'

export const groupings: { value: GroupBy; label: string }[] = [
  { value: 'none', label: 'No grouping' },
  { value: 'priority', label: 'Priority' },
  { value: 'type', label: 'Type' },
  { value: 'category', label: 'Category' },
]

export interface Group {
  key: string
  label: string
  /** A color name, for categories */
  color?: string
  items: Block[]
}

/** The key of blocks that have no category */
export const noCategory = '__none'

/** Puts things in the saved order. Ones not in it follow, in the order they came */
export function inOrder<T extends { id: string }>(things: T[], saved: string[] = []) {
  const at = (id: string) => {
    const index = saved.indexOf(id)
    return index === -1 ? saved.length : index
  }
  return [...things].sort((a, b) => at(a.id) - at(b.id))
}

/**
 * The blocks in groups. Priorities keep the order set under Templates, and types and
 * categories the order the user chose. With `keepEmpty`, a group with nothing in it stays,
 * as a column of a board does
 */
export function groupBlocks(
  items: Block[],
  by: GroupBy,
  lists: TemplateLists,
  order: GroupOrder,
  keepEmpty: boolean,
): Group[] {
  let groups: Group[]
  if (by === 'priority') {
    const none = lists.priorities.find((priority) => priority.is_none)
    groups = [...lists.priorities]
      .sort((a, b) => a.position - b.position)
      .map((priority) => ({
        key: priority.id,
        label: priority.name,
        items: items.filter(
          (block) =>
            block.priority_id === priority.id || (!block.priority_id && priority.id === none?.id),
        ),
      }))
  } else if (by === 'type') {
    groups = inOrder(lists.types, order.type).map((type) => ({
      key: type.id,
      label: type.name,
      items: items.filter((block) => block.type_id === type.id),
    }))
  } else if (by === 'category') {
    groups = [
      ...inOrder(lists.categories, order.category).map((category) => ({
        key: category.id,
        label: category.name,
        color: category.color,
        items: items.filter((block) => block.category_ids.includes(category.id)),
      })),
      {
        key: noCategory,
        label: 'No category',
        items: items.filter((block) => block.category_ids.length === 0),
      },
    ]
  } else {
    groups = [{ key: 'all', label: 'All blocks', items }]
  }
  return keepEmpty ? groups : groups.filter((group) => group.items.length > 0)
}

/** What a block is missing before it counts as organized */
export type Missing = 'category' | 'priority' | 'schedule'

export function missingOf(block: Block, lists: TemplateLists): Missing[] {
  const none = lists.priorities.find((priority) => priority.is_none)
  const missing: Missing[] = []
  if (block.category_ids.length === 0) missing.push('category')
  if (!block.priority_id || block.priority_id === none?.id) missing.push('priority')
  // Repeating blocks without a date of their own have a rhythm instead
  if (!block.start_date && block.recurrence_kind === 'none') missing.push('schedule')
  return missing
}
