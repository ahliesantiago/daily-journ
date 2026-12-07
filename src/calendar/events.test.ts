import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { blockStatus } from './events'
import { placementsOnDay } from './occurrences'

const event = (changes: object = {}) =>
  ({
    id: 'e',
    auto_completes: true,
    status: null,
    start_date: '2026-12-07',
    end_date: '2026-12-07',
    start_time: '09:00:00',
    end_time: '10:00:00',
    pane_position: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    ...changes,
  }) as unknown as Block

const at = (time: string, date = 7) => {
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(2026, 11, date, hours, minutes)
}

describe('past events', () => {
  it('are completed once they end', () => {
    expect(blockStatus(event(), at('09:59'))).toBeNull()
    expect(blockStatus(event(), at('10:00'))).toBe('completed')
  })

  it('without an end, are completed once they start', () => {
    const open = event({ end_time: null, end_date: null })

    expect(blockStatus(open, at('08:59'))).toBeNull()
    expect(blockStatus(open, at('09:00'))).toBe('completed')
  })

  it('without times, are completed after their last day', () => {
    const trip = event({ start_time: null, end_time: null, end_date: '2026-12-08' })

    expect(blockStatus(trip, at('23:59', 8))).toBeNull()
    expect(blockStatus(trip, at('00:00', 9))).toBe('completed')
  })

  it('keep a status they were given', () => {
    expect(blockStatus(event({ status: 'cancelled' }), at('12:00'))).toBe('cancelled')
  })

  it('without a date, are never over', () => {
    expect(blockStatus(event({ start_date: null }), at('12:00'))).toBeNull()
  })

  it('are the only blocks completed this way', () => {
    expect(blockStatus(event({ auto_completes: false }), at('12:00'))).toBeNull()
  })

  it('show as completed on the calendar, one instance at a time when they repeat', () => {
    // The calendar reads the real clock, so these are far in the past and future
    const past = event({ start_date: '2000-01-03', end_date: '2000-01-03' })
    const future = event({ start_date: '2999-01-07', end_date: '2999-01-07' })
    const weekly = event({
      start_date: '2000-01-03',
      end_date: '2000-01-03',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
    })

    expect(placementsOnDay(past, '2000-01-03', 30)[0]!.status).toBe('completed')
    expect(placementsOnDay(future, '2999-01-07', 30)[0]!.status).toBeNull()
    expect(placementsOnDay(weekly, '2000-01-10', 30)[0]!.status).toBe('completed')
    expect(placementsOnDay(weekly, '2999-01-07', 30)[0]!.status).toBeNull()
  })
})
