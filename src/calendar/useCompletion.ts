import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { childrenOf } from '@/blocks/family'
import { blocks, type Block } from '@/data/blocks'
import { amountFor, dailyGoal, trackingOf, type Tracking } from '@/habits/habit'
import { logAmount } from '@/habits/logging'
import { placementsOnDay, type Placement } from './occurrences'
import { unfinishedWithin, type Target } from './subBlocks'
import { useBlockActions } from './useBlockActions'

/** A habit's instance being ticked, waiting for how much it added */
interface Measuring {
  block: Block
  placement: Placement
  day: string
  tracking: Tracking
  suggested: number | null
}

/**
 * The goal an instance of a habit adds to when ticked. Habits with a goal for the day count
 * each instance. Their standing place, with its own count, does not
 */
function countedGoal(block: Block, placement: Placement | undefined) {
  if (!block.habit_direction || !placement || placement.everyDay) return null
  // Only habits have a direction, so the block's own type is the Habits type
  const tracking = trackingOf(placement.block, block.type_id)
  return dailyGoal(tracking) ? tracking : null
}

/** Whether a placement is completed now, read again after earlier changes */
async function completedNow(block: Block, placement: Placement, day: string) {
  const fresh = await blocks.get(block.id, day)
  if (!placement.slot) return fresh.status === 'completed'
  const { on, at } = placement.slot
  return placementsOnDay(fresh, day, 30).some(
    (item) => item.slot?.on === on && item.slot.at === at && item.status === 'completed',
  )
}

/**
 * What a check mark does. Completing a block with unfinished sub-blocks asks about them.
 * An instance of a habit with a daily goal adds to it: one time, or an amount it asks for
 */
export function useCompletion(defaultDuration: number) {
  const actions = useBlockActions()
  const queryClient = useQueryClient()
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  const [asking, setAsking] = useState<{ target: Target; others: Target[] } | null>(null)
  const [measuring, setMeasuring] = useState<Measuring | null>(null)
  const [error, setError] = useState('')

  async function attempt(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  /** Completes or reopens, asking first about unfinished sub-blocks */
  async function change(
    block: Block,
    placement: Placement | undefined,
    day: string,
    done: boolean,
  ) {
    const slot = placement?.slot ?? null
    if (!done && childrenOf(directory.data ?? [], block.id).length > 0) {
      const subBlocks = await blocks.listSubBlocks(day)
      const others = unfinishedWithin(subBlocks, block.id, day, defaultDuration)
      if (others.length > 0) return setAsking({ target: { block, slot }, others })
    }
    await actions.setStatus(block, slot, done ? null : 'completed')
  }

  /** Adds to a habit's goal, then ticks the instance unless reaching the goal already did */
  async function count(block: Block, placement: Placement, day: string, delta: number) {
    await logAmount(block, day, { delta }, block.type_id)
    await queryClient.invalidateQueries({ queryKey: ['block_progress'] })
    const completed = await completedNow(block, placement, day)
    if (delta > 0 && !completed) await change(block, placement, day, false)
    else if (delta < 0 && completed) await change(block, placement, day, true)
    else await queryClient.invalidateQueries({ queryKey: ['blocks'] })
  }

  return {
    error,
    /** `counts: false` only marks it, as the Habits page does beside its own count */
    toggle: (
      block: Block,
      placement: Placement | undefined,
      day: string,
      done: boolean,
      { counts = true }: { counts?: boolean } = {},
    ) =>
      attempt(async () => {
        const tracking = counts ? countedGoal(block, placement) : null
        if (!tracking || !placement) return change(block, placement, day, done)
        if (tracking.unit === 'times') return count(block, placement, day, done ? -1 : 1)
        // Taking the tick back leaves an amount as it is, since it may have been changed since
        if (done) return change(block, placement, day, true)
        const progress = await blocks.listProgress(day, day)
        // A day's total doesn't depend on when weeks start
        const sofar = amountFor(block.id, progress, 'day', day, 'monday')
        const left = tracking.target === null ? null : Math.max(0, tracking.target - sofar)
        setMeasuring({ block, placement, day, tracking, suggested: left })
      }),
    /** Props for the dialog that asks how much an instance added */
    amount: {
      open: measuring !== null,
      title: measuring?.block.title ?? '',
      unit: measuring?.tracking.unit ?? '',
      suggested: measuring?.suggested ?? null,
      onCancel: () => setMeasuring(null),
      onSave: (amount: number) => {
        if (!measuring) return
        const { block, placement, day } = measuring
        setMeasuring(null)
        void attempt(() => count(block, placement, day, amount))
      },
    },
    /** Props for the dialog that asks */
    dialog: {
      open: asking !== null,
      title: asking?.target.block.title ?? '',
      onCancel: () => setAsking(null),
      onChoose: (withSubBlocks: boolean) => {
        if (!asking) return
        const { target, others } = asking
        setAsking(null)
        void attempt(() => actions.completeAll(withSubBlocks ? [target, ...others] : [target]))
      },
    },
  }
}
