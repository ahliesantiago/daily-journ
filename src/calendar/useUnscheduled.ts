import { useQuery } from '@tanstack/react-query'
import { blocks, type Block } from '@/data/blocks'
import type { Settings } from '@/data/settings'
import { isHidden } from './look'
import type { SideItem } from './SideSections'

/** A repeating block without a date has no day for a status to belong to */
const statusOf = (block: Block) => (block.recurrence_kind === 'none' ? block.status : null)

/** The blocks without a date, ready for the Unscheduled list */
export function useUnscheduled({
  settings,
  showHidden,
  look,
  parentName,
  progress,
}: {
  settings: Settings
  showHidden: boolean
  look: (block: Block, status: string | null) => string
  parentName: (block: Block) => string | undefined
  progress: (block: Block) => string
}) {
  // The same list as the Unscheduled filter on the Blocks page
  const query = useQuery({
    queryKey: ['blocks', 'unscheduled'],
    queryFn: () => blocks.list('unscheduled'),
  })
  const all = query.data ?? []

  const items: SideItem[] = all
    .filter((block) => showHidden || !isHidden(settings, statusOf(block)))
    .map((block) => ({
      key: block.id,
      block,
      className: look(block, statusOf(block)),
      parentName: parentName(block),
      progress: progress(block),
      done: statusOf(block) === 'completed',
      completable: block.recurrence_kind === 'none' && !block.is_event,
    }))

  return { items, hiddenCount: all.filter((block) => isHidden(settings, statusOf(block))).length }
}
