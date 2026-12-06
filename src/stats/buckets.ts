import { addDays, addMonths, monthTitle, parseDay } from '@/calendar/dates'
import type { DayTotal } from './engine'
import type { Preset, Range } from './range'

export interface Bucket {
  key: string
  /** Short, for the axis */
  label: string
  /** Long, for the tooltip */
  title: string
  first: string
  last: string
}

const weekday = (day: string) => parseDay(day).toLocaleDateString(undefined, { weekday: 'short' })
const dayTitle = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

/** The steps along a chart's axis: days for a week or month, months for a year or longer */
export function bucketsFor(preset: Preset, range: Range): Bucket[] {
  const found: Bucket[] = []
  if (preset === 'week' || preset === 'month') {
    for (let day = range.first; day <= range.last; day = addDays(day, 1)) {
      found.push({
        key: day,
        label: preset === 'week' ? weekday(day) : String(Number(day.slice(8))),
        title: dayTitle(day),
        first: day,
        last: day,
      })
    }
    return found
  }
  for (
    let month = `${range.first.slice(0, 7)}-01`;
    month <= range.last;
    month = addMonths(month, 1)
  ) {
    found.push({
      key: month.slice(0, 7),
      label: parseDay(month).toLocaleDateString(undefined, { month: 'short' }),
      title: monthTitle(month),
      first: month,
      last: addDays(addMonths(month, 1), -1),
    })
  }
  return found
}

/** Done out of due for each step, with nothing for a step where nothing was due */
export function ratesPerBucket(buckets: Bucket[], days: Map<string, DayTotal>) {
  return buckets.map((bucket) => {
    let done = 0
    let due = 0
    for (const [day, total] of days) {
      if (day >= bucket.first && day <= bucket.last) {
        done += total.done
        due += total.due
      }
    }
    return { bucket, done, due, rate: due > 0 ? done / due : null }
  })
}
