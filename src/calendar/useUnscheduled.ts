import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { blocks, type Block } from '@/data/blocks'
import type { Settings } from '@/data/settings'
import { amountOf, habitTypeOf, reached, trackingOf } from '@/habits/habit'
import { countsRecords, doneBetween } from '@/habits/records'
import { useProgress } from '@/habits/useProgress'
import { useRecording } from '@/habits/useRecording'
import { inShownCategory, isHidden } from './look'
import type { Placement } from './occurrences'
import type { SideItem } from './SideSections'
import { useCounting } from './useCounting'

/** Repeats without set days: counted or ticked on whichever day is being looked at */
const floats = (block: Block) =>
  block.recurrence_kind === 'per_period' || block.recurrence_kind === 'general'

/** The blocks with a place on a day. One that was cancelled or skipped there has none left */
export const placedBlocks = (placements: Placement[]) =>
  new Set(
    placements
      .filter(({ status }) => status !== 'cancelled' && status !== 'skipped')
      .map(({ block }) => block.id),
  )

/**
 * The Unscheduled list of a day: blocks without a date, and ones that have started but
 * repeat without set days
 */
export function useUnscheduled({
  day,
  lists,
  settings,
  showHidden,
  look,
  parentName,
  progress,
  placed,
}: {
  day: string
  lists: TemplateLists | undefined
  settings: Settings
  showHidden: boolean
  look: (block: Block, status: string | null) => string
  parentName: (block: Block) => string | undefined
  progress: (block: Block) => string
  /** The blocks that are already on the day, which the list leaves out */
  placed: ReadonlySet<string>
}) {
  // The same list as the Unscheduled filter on the Blocks page
  const undated = useQuery({
    queryKey: ['blocks', 'unscheduled'],
    queryFn: () => blocks.list('unscheduled'),
  })
  const floating = useQuery({
    queryKey: ['blocks', 'floating', day],
    queryFn: () => blocks.listFloating(day),
  })
  const amounts = useProgress(day, day, settings.weekStartsOn)
  const counting = useCounting(lists)
  const record = useRecording()
  const [recordError, setRecordError] = useState('')
  const habitType = lists && habitTypeOf(lists.types)

  async function tick(block: Block, done: boolean) {
    setRecordError('')
    try {
      await record(block, day, done)
    } catch (caught) {
      setRecordError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  // Ones that repeat without set days come from their own list, with what is saved for them
  const waiting = (undated.data ?? []).filter((block) => !floats(block))
  const all = [...(floating.data ?? []), ...waiting]
    // A repeat that has ended has nothing left to do
    .filter((block) => !(block.repeat_until && block.repeat_until < day))
    .filter((block) => inShownCategory(settings, block))
    // A repeat without set days that was given a place on the day is found there instead
    .filter((block) => !(floats(block) && placed.has(block.id)))
    .map((block) => {
      const tracking = floats(block) ? trackingOf(block, habitType) : null
      const records = countsRecords(block)
      const amount = amountOf(
        block,
        amounts.data ?? [],
        tracking?.period ?? 'day',
        day,
        settings.weekStartsOn,
      )
      const recorded = records && doneBetween(block, day, day) > 0
      // Without anything to count, a tick says it was done on the day
      const tickable =
        records || (floats(block) && !tracking && block.recurrence_kind === 'general')
      const done = tracking
        ? reached(amount, tracking) || recorded
        : records
          ? recorded
          : tickable && amount >= 1
      // Other repeating blocks without a date have no day for a status to belong to
      const status =
        block.recurrence_kind === 'none' ? block.status : done ? ('completed' as const) : null
      return { block, tracking, records, recorded, tickable, status }
    })

  const items: SideItem[] = all
    .filter(({ status }) => showHidden || !isHidden(settings, status))
    .map(({ block, tracking, records, recorded, tickable, status }) => ({
      key: block.id,
      block,
      className: look(block, status),
      parentName: parentName(block),
      progress: progress(block),
      done: records ? recorded : status === 'completed',
      completable: !block.auto_completes && (block.recurrence_kind === 'none' || tickable),
      toggle: records
        ? () => void tick(block, !recorded)
        : tickable
          ? () => void counting.record(block, day, { amount: status ? 0 : 1 })
          : undefined,
      count:
        tracking && !records && !block.auto_completes
          ? () => void counting.record(block, day, { delta: 1 })
          : undefined,
    }))

  return {
    items,
    error: counting.error || recordError || floating.error?.message || '',
    hiddenCount: all.filter(({ status }) => isHidden(settings, status)).length,
  }
}
