import { useQuery } from '@tanstack/react-query'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { blocks, type Block } from '@/data/blocks'
import type { Settings } from '@/data/settings'
import { amountFor, habitTypeOf, reached, trackingOf } from '@/habits/habit'
import { useProgress } from '@/habits/useProgress'
import { isHidden } from './look'
import type { SideItem } from './SideSections'
import { useCounting } from './useCounting'

/** Repeats without set days: counted or ticked on whichever day is being looked at */
const floats = (block: Block) =>
  block.recurrence_kind === 'per_period' || block.recurrence_kind === 'general'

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
}: {
  day: string
  lists: TemplateLists | undefined
  settings: Settings
  showHidden: boolean
  look: (block: Block, status: string | null) => string
  parentName: (block: Block) => string | undefined
  progress: (block: Block) => string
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
  const habitType = lists && habitTypeOf(lists.types)

  const all = [...(floating.data ?? []), ...(undated.data ?? [])]
    // A repeat that has ended has nothing left to do
    .filter((block) => !(block.repeat_until && block.repeat_until < day))
    .map((block) => {
      const tracking = floats(block) ? trackingOf(block, habitType) : null
      const amount = amountFor(
        block.id,
        amounts.data ?? [],
        tracking?.period ?? 'day',
        day,
        settings.weekStartsOn,
      )
      // Without anything to count, a tick records that it was done on the day
      const tickable = floats(block) && !tracking && block.recurrence_kind === 'general'
      const done = tracking ? reached(amount, tracking) : tickable && amount >= 1
      // Other repeating blocks without a date have no day for a status to belong to
      const status =
        block.recurrence_kind === 'none' ? block.status : done ? ('completed' as const) : null
      return { block, tracking, tickable, status }
    })

  const items: SideItem[] = all
    .filter(({ status }) => showHidden || !isHidden(settings, status))
    .map(({ block, tracking, tickable, status }) => ({
      key: block.id,
      block,
      className: look(block, status),
      parentName: parentName(block),
      progress: progress(block),
      done: status === 'completed',
      completable: !block.is_event && (block.recurrence_kind === 'none' || tickable),
      toggle: tickable
        ? () => void counting.record(block, day, { amount: status ? 0 : 1 })
        : undefined,
      count:
        tracking && !block.is_event
          ? () => void counting.record(block, day, { delta: 1 })
          : undefined,
    }))

  return {
    items,
    error: counting.error || floating.error?.message || '',
    hiddenCount: all.filter(({ status }) => isHidden(settings, status)).length,
  }
}
