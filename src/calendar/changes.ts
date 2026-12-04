import type { BlockChanges, OccurrenceChanges, SeriesChanges, Slot } from '@/data/blocks'
import { addDays } from './dates'
import { dayOf, timeOf, type Placement } from './occurrences'

/** Dragging moves and resizes in steps of this many minutes */
export const step = 15

const dayMinutes = 24 * 60

const pad = (value: number) => String(value).padStart(2, '0')
const toTime = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`

function minutesOf(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours! * 60 + minutes!
}

/** A change made by dragging a block */
export interface Change {
  /** When it was moved: the new start, in minutes after midnight, and how far it moved */
  start?: number
  moved?: number
  /** When it was resized: the new length in minutes */
  length?: number
  pane?: number
}

/** Moving a block by some minutes. It stays on its day. Null when nothing moves */
export function moveChange(placement: Placement, minutes: number): Change | null {
  const current = minutesOf(timeOf(placement.from))
  const start = Math.min(dayMinutes - step, Math.max(0, current + minutes))
  return start === current ? null : { start, moved: start - current }
}

/** Making a block longer or shorter by some minutes. Null when nothing changes */
export function resizeChange(placement: Placement, minutes: number): Change | null {
  const length = Math.max(step, placement.length + minutes)
  return length === placement.length ? null : { length }
}

/** Which instances of a repeating block a change applies to */
export type Scope = 'one' | 'future' | 'all'

export type Action =
  | { kind: 'block'; id: string; changes: BlockChanges }
  | { kind: 'occurrence'; id: string; slot: Slot; changes: OccurrenceChanges }
  | { kind: 'series'; id: string; fromDay: string | null; changes: SeriesChanges }

/** The start and end times to save, for a start and a length in minutes */
function times(start: number, length: number | null) {
  if (length === null) return { start: toTime(start), end: null, endDays: null }
  return {
    start: toTime(start),
    end: toTime((start + length) % dayMinutes),
    endDays: Math.floor((start + length) / dayMinutes),
  }
}

/** What to save for a change. The scope only matters for repeating blocks */
export function planChange(placement: Placement, change: Change, scope: Scope): Action {
  const { block, slot } = placement
  const retimed = change.start !== undefined || change.length !== undefined
  const start = change.start ?? minutesOf(timeOf(placement.from))
  const length = change.length ?? (placement.hasEnd ? placement.length : null)
  const pane = change.pane

  if (!slot) {
    const changes: BlockChanges = {}
    if (retimed) {
      const next = times(start, length)
      changes.start_time = next.start
      if (next.end !== null) {
        changes.end_time = next.end
        changes.end_date = addDays(dayOf(placement.from), next.endDays!)
      }
    }
    if (pane !== undefined) changes.pane_position = pane
    return { kind: 'block', id: block.id, changes }
  }

  if (scope === 'one') {
    const changes: OccurrenceChanges = {}
    if (retimed) {
      changes.start_time = toTime(start)
      changes.duration_minutes = length
    }
    if (pane !== undefined) changes.pane_position = pane
    return { kind: 'occurrence', id: block.id, slot: { on: slot.on, at: slot.at }, changes }
  }

  const changes: SeriesChanges = {}
  if (retimed) {
    const seriesStart = minutesOf(block.start_time!)
    let seriesLength: number | null = null
    if (block.end_time) {
      const days = block.end_date
        ? (Date.parse(block.end_date) - Date.parse(block.start_date!)) / (dayMinutes * 60_000)
        : 0
      seriesLength = days * dayMinutes + minutesOf(block.end_time) - seriesStart
    }
    let nextStart = seriesStart
    if (change.start !== undefined) {
      // Hourly blocks have many starts a day, so the series moves by the same amount
      nextStart = slot.hourly
        ? Math.min(dayMinutes - step, Math.max(0, seriesStart + change.moved!))
        : change.start
    }
    changes.time = times(nextStart, change.length ?? seriesLength)
  }
  if (pane !== undefined) changes.pane = pane
  return { kind: 'series', id: block.id, fromDay: scope === 'future' ? slot.on : null, changes }
}
