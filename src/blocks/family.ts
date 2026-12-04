/** How blocks sit inside one another */

export interface Member {
  id: string
  parent_id: string | null
}

/** Blocks nest at most this deep: a block, a sub-block and a sub-sub-block */
export const maxDepth = 3

export const childrenOf = <T extends Member>(all: T[], id: string) =>
  all.filter((block) => block.parent_id === id)

/** The parents of a block, nearest first */
export function ancestorsOf<T extends Member>(all: T[], id: string) {
  const found: T[] = []
  let parent = all.find((block) => block.id === id)?.parent_id
  while (parent && found.length < maxDepth) {
    const block = all.find((item) => item.id === parent)
    if (!block) break
    found.push(block)
    parent = block.parent_id
  }
  return found
}

/** Everything inside a block, at any depth */
export function descendantsOf<T extends Member>(all: T[], id: string, depth = 1): T[] {
  if (depth >= maxDepth) return []
  return childrenOf(all, id).flatMap((child) => [child, ...descendantsOf(all, child.id, depth + 1)])
}

/** How many levels there are below a block */
function heightOf(all: Member[], id: string, depth = 1): number {
  if (depth >= maxDepth) return 0
  return Math.max(0, ...childrenOf(all, id).map((child) => 1 + heightOf(all, child.id, depth + 1)))
}

/** Whether a block can have a new sub-block */
export const canAddChild = (all: Member[], id: string) => ancestorsOf(all, id).length + 1 < maxDepth

/** The blocks that can be put inside a block: ones without a parent, that fit and make no loop */
export function attachable<T extends Member>(all: T[], parentId: string) {
  const above = new Set(ancestorsOf(all, parentId).map((block) => block.id))
  const levels = ancestorsOf(all, parentId).length + 1
  return all.filter(
    (block) =>
      block.id !== parentId &&
      !block.parent_id &&
      !above.has(block.id) &&
      levels + 1 + heightOf(all, block.id) <= maxDepth,
  )
}
