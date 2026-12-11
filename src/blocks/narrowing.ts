import type { Block, Narrowing } from '@/data/blocks'
import type { TemplateLists } from './useTemplateLists'

/** The filters of the Blocks page, as they are kept in the address */
export const narrowingKeys = ['category', 'tag', 'type', 'priority'] as const

export type NarrowingKey = (typeof narrowingKeys)[number]

export type Chosen = Partial<Record<NarrowingKey, string>>

export function chosenOf(params: URLSearchParams): Chosen {
  const chosen: Chosen = {}
  for (const key of narrowingKeys) {
    const value = params.get(key)
    if (value) chosen[key] = value
  }
  return chosen
}

/** What the list asks the database for. Blocks with no priority count as the None priority */
export function narrowingOf(chosen: Chosen, lists: TemplateLists | undefined): Narrowing {
  const none = lists?.priorities.find((priority) => priority.is_none)
  return {
    categoryId: chosen.category,
    tagId: chosen.tag,
    typeId: chosen.type,
    priority: chosen.priority
      ? { id: chosen.priority, none: chosen.priority === none?.id }
      : undefined,
  }
}

/** The same test on the page, for the views that load their own blocks */
export function matches(block: Block, { categoryId, tagId, typeId, priority }: Narrowing) {
  if (categoryId && !block.category_ids.includes(categoryId)) return false
  if (tagId && !block.tag_ids.includes(tagId)) return false
  if (typeId && block.type_id !== typeId) return false
  if (priority) {
    const own = block.priority_id === priority.id || (priority.none && !block.priority_id)
    if (!own) return false
  }
  return true
}

/** Each chosen filter with the name of what it picks, for its chip */
export function describeChosen(chosen: Chosen, lists: TemplateLists) {
  const names: Record<NarrowingKey, { id: string; name: string }[]> = {
    category: lists.categories,
    tag: lists.tags,
    type: lists.types,
    priority: lists.priorities,
  }
  return narrowingKeys.flatMap((key) => {
    const id = chosen[key]
    if (!id) return []
    // A filter left over from something since deleted still shows, so it can be removed
    const name = names[key].find((item) => item.id === id)?.name ?? 'Deleted'
    return [{ key, id, name }]
  })
}
