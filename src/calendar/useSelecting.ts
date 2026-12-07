import { useState } from 'react'
import type { Block } from '@/data/blocks'
import type { Scope } from './changes'
import type { Placement } from './occurrences'
import { useBlockActions } from './useBlockActions'
import type { useDragging } from './useDragging'

interface Picked {
  placement: Placement
  day: string
}

const idOf = (placement: Placement, day: string) => `${day}|${placement.key}`

/**
 * Blocks chosen on the hours, for quick actions. Holding a block starts it, and then a tap
 * chooses more. One chosen block can still be dragged, with its move waiting to be saved, and
 * dragging another block after it waits beside that move. Several chosen blocks cannot be dragged
 */
export function useSelecting(
  /** Where a move waits, on views with hours to drag on */
  dragging: Pick<ReturnType<typeof useDragging>, 'commit' | 'discard'> | undefined,
  /** What is on show, such as the day: moving on to another one lets go of the chosen */
  shown: string,
) {
  const actions = useBlockActions()
  const [state, setState] = useState<{ shown: string; items: Map<string, Picked> }>({
    shown,
    items: new Map(),
  })
  const chosen = state.shown === shown ? state.items : new Map<string, Picked>()
  const setChosen = (items: Map<string, Picked>) => setState({ shown, items })
  const [error, setError] = useState('')
  const items = [...chosen.values()]

  function clear() {
    setChosen(new Map())
    dragging?.discard()
  }

  function toggle(placement: Placement, day: string) {
    const id = idOf(placement, day)
    const next = new Map(chosen)
    if (next.has(id)) next.delete(id)
    else next.set(id, { placement, day })
    setChosen(next)
    // Letting go of the last chosen block gives up the moves that wait
    if (next.size === 0) {
      dragging?.discard()
      setError('')
    }
  }

  async function run(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
      clear()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  /** The whole block each chosen one belongs to, once each */
  const wholeBlocks = () => {
    const found = new Map<string, Block>()
    for (const { placement } of items) {
      const block = placement.series ?? placement.block
      found.set(block.id, block)
    }
    return [...found.values()]
  }

  return {
    active: chosen.size > 0,
    count: chosen.size,
    error,
    picked: (placement: Placement, day: string) => chosen.has(idOf(placement, day)),
    toggle,
    begin: (placement: Placement, day: string) =>
      setChosen(new Map([[idOf(placement, day), { placement, day }]])),
    /** Blocks can be dragged unless several are chosen */
    movable: () => chosen.size <= 1,
    clear,
    /** Saves the move that waits, and lets go of the chosen */
    save: () => {
      dragging?.commit()
      setChosen(new Map())
    },
    repeats: items.some(({ placement }) => placement.slot !== null),
    canFuture: items.every(
      ({ placement }) => !placement.slot || (!placement.slot.hourly && !placement.slot.added),
    ),
    archive: () =>
      run(async () => {
        for (const block of wholeBlocks()) await actions.archive(block, true)
      }),
    /** Sub-blocks are kept, as when deleting only the block itself */
    remove: (scope: Scope) =>
      run(async () => {
        const whole = new Map<string, Block>()
        for (const { placement } of items) {
          const block = placement.series ?? placement.block
          if (!placement.slot || scope === 'all') whole.set(block.id, block)
          else {
            const days = scope === 'future' && !placement.slot.hourly && !placement.slot.added
            await actions.removeDays(placement, days ? 'future' : 'one', false)
          }
        }
        for (const block of whole.values()) await actions.remove(block)
      }),
  }
}
