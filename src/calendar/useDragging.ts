import { useState } from 'react'
import type { Block } from '@/data/blocks'
import { combineChanges, type Change, type Scope } from './changes'
import { addDays } from './dates'
import { carried } from './follow'
import type { Placement } from './occurrences'
import { scopesFor } from './shift'
import { useBlockActions } from './useBlockActions'

/** A block as it will look once a drag is saved */
function moved(placement: Placement, change: Change): Placement {
  const start = Math.max(0, placement.startMinutes + (change.moved ?? 0))
  const end =
    change.length !== undefined ? start + change.length : placement.endMinutes + (change.moved ?? 0)
  return {
    ...placement,
    startMinutes: start,
    endMinutes: Math.min(24 * 60, end),
    pane: change.pane ?? placement.pane,
  }
}

interface Drag {
  placement: Placement
  change: Change
  /** The day it was dragged from */
  day: string
}

/**
 * Saving drags on the hours of one or more days. A repeating block asks which repeats to
 * change first. Until it is saved or given up, the block shows where it was dropped
 */
export function useDragging(placementsOn: (day: string) => Placement[], subBlocks: Block[]) {
  const actions = useBlockActions()
  const [pending, setPending] = useState<Drag | null>(null)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')

  /** The sub-blocks inside a block, which move when it does */
  const inside = (placement: Placement, day: string) =>
    carried(placement, placementsOn(day), subBlocks)

  async function save({ placement, change, day }: Drag, scope: Scope) {
    setAsking(false)
    setError('')
    try {
      await actions.drag({
        placement,
        change,
        scope,
        followers: inside(placement, day),
        subBlocks,
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
    setPending(null)
  }

  /** Where blocks show while a drag waits: the dragged one, and its sub-blocks with it */
  function preview(byDay: Map<string, Placement[]>) {
    if (!pending) return byDay
    const { placement, change, day } = pending
    const along = change.moved || change.days ? inside(placement, day) : []
    const follow: Change = { moved: change.moved, days: change.days }
    const next = new Map([...byDay].map(([key, items]) => [key, [...items]]))
    const target = addDays(day, change.days ?? 0)

    for (const item of byDay.get(day) ?? []) {
      const own = item.key === placement.key
      if (!own && !along.some((other) => other.key === item.key)) continue
      next.set(
        day,
        next.get(day)!.filter((other) => other.key !== item.key),
      )
      next.get(target)?.push(moved(item, own ? change : follow))
    }
    return next
  }

  /** Asks which repeats when the block repeats, and otherwise saves */
  function settle(next: Drag) {
    // An instance added by hand is only itself, so there is nothing to ask
    if (next.placement.slot?.added) void save(next, 'one')
    else if (next.placement.slot) setAsking(true)
    else void save(next, 'all')
  }

  return {
    error,
    preview,
    /** Whether a move waits to be saved or given up */
    waiting: pending !== null,
    /**
     * A drag that only shows where the block would go. A later one carries on from there. It
     * is saved by `commit` or put back by `discard`
     */
    hold: (placement: Placement, change: Change, day: string) =>
      setPending((current) => {
        if (!current || current.placement.key !== placement.key) {
          return { placement, change, day }
        }
        const total = combineChanges(current.placement, current.change, change)
        return total && { ...current, change: total }
      }),
    commit: () => pending && settle(pending),
    discard: () => {
      setAsking(false)
      setPending(null)
    },
    carriedBy: (placement: Placement, day: string) =>
      inside(placement, day).map((item) => item.key),
    drag: (placement: Placement, change: Change, day: string) => {
      const next = { placement, change, day }
      setPending(next)
      settle(next)
    },
    /** Props for the dialog that asks which repeats */
    dialog: {
      open: asking,
      title: pending?.placement.block.title ?? '',
      choices: pending ? scopesFor(pending.placement, pending.change) : { scopes: [] },
      onChoose: (scope: Scope) => pending && void save(pending, scope),
      onCancel: () => {
        setAsking(false)
        setPending(null)
      },
    },
  }
}
