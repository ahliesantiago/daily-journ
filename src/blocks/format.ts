import type { Block } from '@/data/blocks'
import { isAllDay } from './allDay'

/** Dates are saved as YYYY-MM-DD. Reads one as a date on that day, wherever the user is */
function day(value: string) {
  const [year, month, date] = value.split('-').map(Number)
  return new Date(year!, month! - 1, date)
}

const formatDay = (value: string) =>
  day(value).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

/** Times are saved as HH:MM:SS */
export function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Describes when a block is, such as "Fri 5 Dec · 9:00 AM – 9:30 AM" */
export function describeSchedule(
  block: Pick<Block, 'start_date' | 'end_date' | 'start_time' | 'end_time'>,
) {
  const times = isAllDay(block)
    ? 'All day'
    : block.start_time
      ? block.end_time
        ? `${formatTime(block.start_time)} – ${formatTime(block.end_time)}`
        : formatTime(block.start_time)
      : null

  if (!block.start_date) return times ? `Unscheduled · ${times}` : 'Unscheduled'

  const days =
    block.end_date && block.end_date !== block.start_date
      ? `${formatDay(block.start_date)} – ${formatDay(block.end_date)}`
      : formatDay(block.start_date)
  return `${days} · ${times ?? 'No Fixed Schedule'}`
}

/** " until Fri 5 Dec" for a block that stops repeating, otherwise empty */
export function describeUntil(block: Pick<Block, 'repeat_until'>) {
  return block.repeat_until ? ` until ${formatDay(block.repeat_until)}` : ''
}
