import type { BlockStats } from './engine'

export interface Filters {
  /** A category's id, or empty for all */
  category: string
  /** A type's id, or empty for all */
  type: string
}

/** The blocks the filters let through. Types that complete by themselves leave out: they are attended, not done */
export function visible(all: BlockStats[], { category, type }: Filters) {
  return all.filter(
    ({ block }) =>
      !block.auto_completes &&
      (!category || block.category_ids.includes(category)) &&
      (!type || block.type_id === type),
  )
}
