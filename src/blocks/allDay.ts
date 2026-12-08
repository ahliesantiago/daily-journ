import type { Block } from '@/data/blocks'

/** An all-day block is saved as lasting from the first minute of its day to the last */
export const allDayStart = '00:00'
export const allDayEnd = '23:59'

/** Whether a block is meant to take the whole day, rather than a time of it */
export const isAllDay = (block: Pick<Block, 'start_time' | 'end_time'>) =>
  block.start_time?.slice(0, 5) === allDayStart && block.end_time?.slice(0, 5) === allDayEnd
