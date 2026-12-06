import { formatMinutes } from '@/calendar/dates'

/** Text with the time put in at a place, on a line of its own. Gives where typing goes on */
export function withTime(text: string, at: number, now: Date) {
  const before = text.slice(0, at)
  const stamp = `${before && !before.endsWith('\n') ? '\n' : ''}${formatMinutes(now.getHours() * 60 + now.getMinutes())} – `
  return { text: before + stamp + text.slice(at), cursor: before.length + stamp.length }
}
