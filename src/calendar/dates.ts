/** Days are YYYY-MM-DD, in the device's own calendar */

const pad = (value: number) => String(value).padStart(2, '0')

export function toDay(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseDay(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year!, month! - 1, date)
}

export const isDay = (value: string | null): value is string =>
  Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && toDay(parseDay(value)) === value)

export function addDays(day: string, count: number) {
  const date = parseDay(day)
  date.setDate(date.getDate() + count)
  return toDay(date)
}

export const longDay = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

/** A time of day, such as 9:30 AM, from minutes since midnight */
export function formatMinutes(minutes: number) {
  return new Date(2000, 0, 1, Math.floor(minutes / 60) % 24, minutes % 60).toLocaleTimeString(
    undefined,
    { hour: 'numeric', minute: '2-digit' },
  )
}

export const formatHour = (hour: number) =>
  new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' })

/** The same day some months away, or that month's last day when it is shorter */
export function addMonths(day: string, count: number) {
  const date = parseDay(day)
  const target = new Date(date.getFullYear(), date.getMonth() + count, 1)
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(date.getDate(), last))
  return toDay(target)
}

/** Such as "Mon, Dec 7" */
export const mediumDay = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

/** Such as "Dec 7" */
export const monthDay = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

export const monthTitle = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export const shortWeekday = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { weekday: 'short' })

/** The first day of the week a day is in */
export function startOfWeek(day: string, weekStartsOn: 'monday' | 'sunday') {
  const weekday = parseDay(day).getDay()
  return addDays(day, -(weekStartsOn === 'monday' ? (weekday + 6) % 7 : weekday))
}

/** The days a month's grid shows: whole weeks that cover the month */
export function monthGrid(day: string, weekStartsOn: 'monday' | 'sunday') {
  const month = day.slice(0, 7)
  const days: string[] = []
  let current = startOfWeek(`${month}-01`, weekStartsOn)
  do {
    for (let index = 0; index < 7; index += 1) {
      days.push(current)
      current = addDays(current, 1)
    }
  } while (current.slice(0, 7) === month)
  return days
}

/** `count` days from `first` */
export const daysFrom = (first: string, count: number) =>
  Array.from({ length: count }, (_, index) => addDays(first, index))

/** Whole days between two dates */
export const daysBetween = (first: string, last: string) =>
  Math.round((Date.parse(last) - Date.parse(first)) / 86_400_000)
