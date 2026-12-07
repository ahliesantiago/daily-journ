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
  /** Waiting for a save, rather than saving at once */
  held: boolean
}

/**
 * Saving drags on the hours of one or more days. A repeating block asks which repeats to
 * change first. Until they are saved or given up, blocks show where they were dropped
 */
export function useDragging(placementsOn: (day: string) => Placement[], subBlocks: Block[]) {
  const actions = useBlockActions()
  const [pending, setPending] = useState<Drag[]>([])
  /** The drags being saved, the first being the one that is saving or asking */
  const [queue, setQueue] = useState<Drag[]>([])
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')

  /** The sub-blocks inside a block, which move when it does */
  const inside = (placement: Placement, day: string) =>
    carried(placement, placementsOn(day), subBlocks)

  /** Saves the first of the drags, and then goes on with the rest */
  async function save(drag: Drag, scope: Scope, rest: Drag[]) {
    setAsking(false)
    setError('')
    try {
      await actions.drag({
        placement: drag.placement,
        change: drag.change,
        scope,
        followers: inside(drag.placement, drag.day),
        subBlocks,
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
      // What did not get saved stays, to be tried again or put back
      setQueue([])
      return
    }
    setPending((current) => current.filter((other) => other !== drag))
    proceed(rest)
  }

  /** Asks which repeats when the block repeats, and otherwise saves */
  function proceed(rest: Drag[]) {
    setQueue(rest)
    const [next] = rest
    if (!next) return
    // An instance added by hand is only itself, so there is nothing to ask
    if (next.placement.slot?.added) void save(next, 'one', rest.slice(1))
    else if (next.placement.slot) setAsking(true)
    else void save(next, 'all', rest.slice(1))
  }

  /** Where blocks show while drags wait: the dragged ones, and their sub-blocks with them */
  function preview(byDay: Map<string, Placement[]>) {
    if (!pending.length) return byDay
    const next = new Map([...byDay].map(([key, items]) => [key, [...items]]))

    for (const { placement, change, day } of pending) {
      const along = change.moved || change.days ? inside(placement, day) : []
      const follow: Change = { moved: change.moved, days: change.days }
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
    }
    return next
  }

  const head = queue[0]

  return {
    error,
    preview,
    /** Whether a move waits to be saved or given up */
    waiting: pending.some(({ held }) => held),
    /**
     * A drag that only shows where the block would go. A later one on the same block carries
     * on from there, and one on another block waits beside it. They are saved together by
     * `commit` or put back by `discard`
     */
    hold: (placement: Placement, change: Change, day: string) =>
      setPending((current) => {
        const same = current.find(({ placement: other }) => other.key === placement.key)
        if (!same) return [...current, { placement, change, day, held: true }]
        const total = combineChanges(same.placement, same.change, change)
        // Back where it started: nothing is left to save
        if (!total) return current.filter((other) => other !== same)
        return current.map((other) => (other === same ? { ...same, change: total } : other))
      }),
    commit: () => {
      const held = pending.filter((drag) => drag.held)
      if (held.length) proceed(held)
    },
    discard: () => {
      setAsking(false)
      setQueue([])
      setPending([])
    },
    carriedBy: (placement: Placement, day: string) =>
      inside(placement, day).map((item) => item.key),
    drag: (placement: Placement, change: Change, day: string) => {
      const next = { placement, change, day, held: false }
      setPending((current) => [...current, next])
      proceed([next])
    },
    /** Props for the dialog that asks which repeats */
    dialog: {
      open: asking,
      title: head?.placement.block.title ?? '',
      choices: head ? scopesFor(head.placement, head.change) : { scopes: [] },
      onChoose: (scope: Scope) => head && void save(head, scope, queue.slice(1)),
      onCancel: () => {
        setAsking(false)
        setQueue([])
        // A drag that was not waiting is put back, and the others stay waiting
        setPending((current) => current.filter(({ held }) => held))
      },
    },
  }
}
