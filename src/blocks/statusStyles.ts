/** How a block looks in the Daily view once it has a status */
export type Display = 'hide' | 'gray_out' | 'cross_out' | 'keep'

export type BlockStatus = 'completed' | 'skipped' | 'cancelled'

export const displayOptions: { value: Display; label: string }[] = [
  { value: 'hide', label: 'Hide' },
  { value: 'gray_out', label: 'Gray out' },
  { value: 'cross_out', label: 'Cross out and gray out' },
  { value: 'keep', label: 'Keep as is' },
]

/** What a new account starts with */
export const defaultDisplays: Record<BlockStatus, Display> = {
  completed: 'gray_out',
  skipped: 'cross_out',
  cancelled: 'gray_out',
}

/** Cancelled blocks fade much more than the others, so they read as set aside */
const fade: Record<BlockStatus, string> = {
  completed: 'opacity-60 grayscale',
  skipped: 'opacity-60 grayscale',
  cancelled: 'opacity-30 grayscale',
}

/** The classes for a block with this status. Null means the block is not shown */
export function statusClass(display: Display, status: BlockStatus) {
  switch (display) {
    case 'hide':
      return null
    case 'gray_out':
      return fade[status]
    case 'cross_out':
      return `${fade[status]} line-through`
    default:
      return ''
  }
}

export const statusLabels: Record<BlockStatus, string> = {
  completed: 'Completed',
  skipped: 'Skipped',
  cancelled: 'Cancelled',
}
