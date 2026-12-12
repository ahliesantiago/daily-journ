import { useQuery } from '@tanstack/react-query'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { blockLook, inShownCategory, isHidden } from './look'
import { placementsOnDay, type Placement } from './occurrences'

/** Blocks without times come first, then by time, then by title */
const inOrder = (a: Placement, b: Placement) =>
  Number(a.kind === 'timed') - Number(b.kind === 'timed') ||
  a.startMinutes - b.startMinutes ||
  a.block.title.localeCompare(b.block.title)

/** The blocks on each of some days, with how they look */
export function useRange(days: string[], lists: TemplateLists | undefined, showHidden: boolean) {
  const settings = useSettings().data ?? defaultSettings
  const first = days[0]!
  const last = days.at(-1)!
  const query = useQuery({
    queryKey: ['blocks', 'range', first, last],
    queryFn: () => blocks.listForRange(first, last),
  })
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })

  const placed = days.map((day) => ({
    day,
    items: (query.data ?? [])
      .filter((block) => inShownCategory(settings, block))
      .flatMap((block) => placementsOnDay(block, day, settings.defaultDurationMinutes)),
  }))
  const hiddenCount = placed
    .flatMap(({ items }) => items)
    .filter((item) => isHidden(settings, item.status)).length
  const byDay = new Map(
    placed.map(({ day, items }) => [
      day,
      items.filter((item) => showHidden || !isHidden(settings, item.status)).sort(inOrder),
    ]),
  )

  return {
    query,
    byDay,
    hiddenCount,
    settings,
    look: (placement: Placement) => blockLook(placement.block, placement.status, lists, settings),
    parentName: (block: Block) =>
      directory.data?.find((entry) => entry.id === block.parent_id)?.title,
  }
}
