/**
 * Date and time fields work with local values like "2026-12-05T09:30",
 * the format of a datetime-local input
 */

const pad = (value: number) => String(value).padStart(2, '0')

function format(date: Date) {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function addMinutes(value: string, minutes: number) {
  const date = new Date(value)
  date.setMinutes(date.getMinutes() + minutes)
  return format(date)
}

export function minutesBetween(from: string, to: string) {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000)
}

/** Splits "2026-12-05T09:30" into "2026-12-05" and "09:30". Either may be empty */
export function split(value: string) {
  return { date: value.slice(0, 10), time: value.slice(11, 16) }
}

/** Joins a date and time. Without a time, only the date is kept */
export function join(date: string | null, time: string | null) {
  if (!date) return ''
  return time ? `${date}T${time.slice(0, 5)}` : date
}
