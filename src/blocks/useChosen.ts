import { useState } from 'react'
import type { Block } from '@/data/blocks'

/**
 * Blocks chosen on the Blocks page, for quick actions. What is chosen is let go of when
 * `scope` changes, such as when another filter or view is shown
 */
export function useChosen(scope: string) {
  const [state, setState] = useState<{ scope: string; items: Map<string, Block> }>({
    scope,
    items: new Map(),
  })
  const items = state.scope === scope ? state.items : new Map<string, Block>()
  const set = (next: Map<string, Block>) => setState({ scope, items: next })

  return {
    active: items.size > 0,
    count: items.size,
    blocks: [...items.values()],
    picked: (block: Block) => items.has(block.id),
    toggle: (block: Block) => {
      const next = new Map(items)
      if (next.has(block.id)) next.delete(block.id)
      else next.set(block.id, block)
      set(next)
    },
    begin: (block: Block) => set(new Map([[block.id, block]])),
    /** Only a lone chosen block can be dragged, and any block when none are chosen */
    movable: (block: Block) => items.size === 0 || (items.size === 1 && items.has(block.id)),
    clear: () => set(new Map()),
  }
}

export type Chosen = ReturnType<typeof useChosen>
