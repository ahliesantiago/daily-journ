import { useQuery } from '@tanstack/react-query'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { blockLook, inShownCategory, statusShown, type StatusChoices } from './look'
import { placementsOnDay, type Placement } from './occurrences'

/** Blocks without times come first, then by time, then by title */
const inOrder = (a: Placement, b: Placement) =>
  Number(a.kind === 'timed') - Number(b.kind === 'timed') ||
  a.startMinutes - b.startMinutes ||
  a.block.title.localeCompare(b.block.title)

/** The blocks on each of some days, with how they look */
/** `choices`: what the calendar's tabs show of finished blocks */
export function useRange(days: string[], lists: TemplateLists | undefined, choices: StatusChoices) {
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
  const byDay = new Map(
    placed.map(({ day, items }) => [
      day,
      items.filter((item) => statusShown(settings, item.status, choices)).sort(inOrder),
    ]),
  )

  return {
    query,
    byDay,
    settings,
    look: (placement: Placement) => blockLook(placement.block, placement.status, lists, settings),
    parentName: (block: Block) =>
      directory.data?.find((entry) => entry.id === block.parent_id)?.title,
  }
}
