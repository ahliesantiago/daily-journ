import type { BlockChanges, OccurrenceChanges, SeriesChanges, Slot } from '@/data/blocks'
import { addDays } from './dates'
import { dayOf, timeOf, type Placement } from './occurrences'
import { seriesShift, type SeriesShift } from './shift'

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
  /** When it was moved to another day: how many days later, or earlier when negative */
  days?: number
  /** When it was resized: the new length in minutes */
  length?: number
  pane?: number
}

/**
 * Moving a block by some minutes within the day, and maybe to another day.
 * Null when nothing moves
 */
export function moveChange(placement: Placement, minutes: number, days = 0): Change | null {
  const current = minutesOf(timeOf(placement.from))
  const start = Math.min(dayMinutes - step, Math.max(0, current + minutes))
  if (start === current && !days) return null
  return { start, moved: start - current, ...(days ? { days } : {}) }
}

/** Making a block longer or shorter by some minutes. Null when nothing changes */
export function resizeChange(placement: Placement, minutes: number): Change | null {
  const length = Math.max(step, placement.length + minutes)
  return length === placement.length ? null : { length }
}

/**
 * A second change made to a block that is already waiting to be saved, as one change from the
 * block's original place. `placement` is the block as it was before the first change. Null when
 * the two cancel out
 */
export function combineChanges(placement: Placement, first: Change, second: Change): Change | null {
  const original = minutesOf(timeOf(placement.from))
  const days = (first.days ?? 0) + (second.days ?? 0)
  const next: Change = {}

  const movedBy = (first.moved ?? 0) + (second.moved ?? 0)
  if (first.start !== undefined || second.start !== undefined) {
    const start = Math.min(dayMinutes - step, Math.max(0, original + movedBy))
    // Like a move to another day, which keeps its time but still names it
    if (start !== original || days) {
      next.start = start
      next.moved = start - original
    }
  }
  if (days) next.days = days

  // A second resize is measured from the original length, so it is added to the first
  if (first.length !== undefined || second.length !== undefined) {
    const length = Math.max(
      step,
      (first.length ?? placement.length) + (second.length ?? placement.length) - placement.length,
    )
    if (length !== placement.length) next.length = length
  }
  const pane = second.pane ?? first.pane
  if (pane !== undefined) next.pane = pane

  return Object.keys(next).length ? next : null
}

/** Which instances of a repeating block a change applies to */
export type Scope = 'one' | 'future' | 'all'

export type Action =
  | { kind: 'block'; id: string; changes: BlockChanges }
  | { kind: 'occurrence'; id: string; slot: Slot; changes: OccurrenceChanges }
  | { kind: 'series'; id: string; fromDay: string | null; changes: SeriesChanges }
  /** A series moved to other days, with a new time when it changed too */
  | {
      kind: 'shift'
      id: string
      fromDay: string | null
      shift: SeriesShift
      changes: SeriesChanges
    }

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
  const date = addDays(dayOf(placement.from), change.days ?? 0)

  if (!slot) {
    const changes: BlockChanges = {}
    if (retimed) {
      const next = times(start, length)
      changes.start_time = next.start
      if (change.days) changes.start_date = date
      if (next.end !== null) {
        changes.end_time = next.end
        changes.end_date = addDays(date, next.endDays!)
      } else if (change.days && block.end_date) {
        // A timed block without an end can't keep a last day that its new start has passed
        changes.end_date = null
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
    // Back on the series' own day, it no longer counts as moved
    if (change.days) changes.moved_to = date === slot.on ? null : date
    if (pane !== undefined) changes.pane_position = pane
    return { kind: 'occurrence', id: block.id, slot: { on: slot.on, at: slot.at }, changes }
  }

  const changes: SeriesChanges = {}
  // A move to another day that keeps the time leaves the series' time alone
  if (change.length !== undefined || (change.start !== undefined && change.moved !== 0)) {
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
  const fromDay = scope === 'future' ? slot.on : null
  if (change.days) {
    const shift = seriesShift(block, slot.on, change.days)
    return { kind: 'shift', id: block.id, fromDay, shift, changes }
  }
  return { kind: 'series', id: block.id, fromDay, changes }
}
