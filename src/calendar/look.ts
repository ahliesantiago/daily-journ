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

/** A finished white or gray block: like a faded colored one, with a dashed outline */
const finishedPale =
  'bg-gray-200 text-gray-600 border-dashed border-gray-400 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-500'

/** Whether the settings hide a block with this status */
export const isHidden = (settings: Settings, status: string | null) =>
  Boolean(status && settings[displayKeys[status as BlockStatus]] === 'hide')

/**
 * What the calendar's tabs chose for completed blocks, and for skipped and cancelled ones.
 * Null follows the settings
 */
export interface StatusChoices {
  completed: boolean | null
  setAside: boolean | null
}

export const noChoices: StatusChoices = { completed: null, setAside: null }

/**
 * Whether each status tab is on. Skipped and cancelled share one: with either set to Hide it
 * starts off, so its first tap shows what is hidden
 */
export const tabsOn = (settings: Settings, choices: StatusChoices) => ({
  completed: choices.completed ?? settings.completedDisplay !== 'hide',
  setAside:
    choices.setAside ??
    (settings.skippedDisplay !== 'hide' && settings.cancelledDisplay !== 'hide'),
})

/** Whether the calendar shows a block with this status */
export function statusShown(settings: Settings, status: string | null, choices: StatusChoices) {
  const choice =
    status === 'completed'
      ? choices.completed
      : status === 'skipped' || status === 'cancelled'
        ? choices.setAside
        : null
  return choice ?? !isHidden(settings, status)
}

/** Whether the calendar shows a block: any one of its categories being shown is enough */
export const inShownCategory = (settings: Settings, block: Block) =>
  settings.hiddenCategoryIds.length === 0 ||
  block.category_ids.length === 0 ||
  block.category_ids.some((id) => !settings.hiddenCategoryIds.includes(id))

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
  const shown = display === 'hide' ? 'gray_out' : display
  const faded = statusClass(shown, status as BlockStatus)
  // Fading barely changes a white or gray block, so a finished one turns a muted gray instead
  if (shown !== 'keep' && (category?.color === 'light' || category?.color === 'gray')) {
    return `${finishedPale} ${faded}`
  }
  return `${base} ${faded}`
}

export const describeTime = (placement: Placement) =>
  placement.kind === 'unfixed'
    ? 'No Fixed Schedule'
    : `${formatMinutes(placement.startMinutes)} – ${formatMinutes(placement.endMinutes)}`
