import { statusClass, type BlockStatus } from '@/blocks/statusStyles'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import type { Settings } from '@/data/settings'
import { colorClass } from '@/templates/colors'
import { formatMinutes } from './dates'
import type { Placement } from './occurrences'

const displayKeys = {
  completed: 'completedDisplay',
  skipped: 'skippedDisplay',
  cancelled: 'cancelledDisplay',
} as const satisfies Record<BlockStatus, keyof Settings>

/** Whether the settings hide a block with this status */
export const isHidden = (settings: Settings, status: string | null) =>
  Boolean(status && settings[displayKeys[status as BlockStatus]] === 'hide')

/** The classes of a block on the calendar: its color, and how the settings show its status */
export function blockLook(
  block: Block,
  status: string | null,
  lists: TemplateLists | undefined,
  settings: Settings,
) {
  const category = lists?.categories.find((item) => block.category_ids.includes(item.id))
  const colors = category ? colorClass(category.color) : 'bg-primary/15 text-foreground'
  const base = `${colors} border-black/10 dark:border-white/10`
  if (!status) return base

  const display = settings[displayKeys[status as BlockStatus]]
  // A hidden block that is shown anyway looks set aside
  const faded = statusClass(display === 'hide' ? 'gray_out' : display, status as BlockStatus)
  return `${base} ${faded}`
}

export const describeTime = (placement: Placement) =>
  placement.kind === 'unfixed'
    ? 'No fixed schedule'
    : `${formatMinutes(placement.startMinutes)} – ${formatMinutes(placement.endMinutes)}`
