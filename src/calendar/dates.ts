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
