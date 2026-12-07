import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { combineChanges, moveChange, planChange, resizeChange } from './changes'
import { placementsOnDay } from './occurrences'

const base = {
  id: 'b',
  start_date: '2026-12-07',
  end_date: '2026-12-07',
  start_time: '09:00:00',
  end_time: '10:00:00',
  pane_position: null,
  recurrence_kind: 'none',
  recurrence_rule: null,
  repeat_until: null,
  status: null,
} as unknown as Block

const daily = { recurrence_kind: 'schedule', recurrence_rule: 'FREQ=DAILY' }

const at = (changes: Partial<Block> = {}, day = '2026-12-07') =>
  placementsOnDay({ ...base, ...changes }, day, 30)[0]!

describe('moving and resizing', () => {
  it('moves within the day', () => {
    expect(moveChange(at(), 90)).toEqual({ start: 630, moved: 90 })
    expect(moveChange(at(), -600)).toEqual({ start: 0, moved: -540 })
    expect(moveChange(at(), 2000)).toEqual({ start: 1425, moved: 885 })
    expect(moveChange(at(), 0)).toBeNull()
  })

  it('resizes down to a quarter of an hour', () => {
    expect(resizeChange(at(), 30)).toEqual({ length: 90 })
    expect(resizeChange(at(), -500)).toEqual({ length: 15 })
    expect(resizeChange(at(), 0)).toBeNull()
  })
})

describe('combining changes made while a move waits', () => {
  it('adds a second move to the first', () => {
    const first = moveChange(at(), 60)!
    const second = moveChange(at(), 30)!
    expect(combineChanges(at(), first, second)).toEqual({ start: 630, moved: 90 })
  })

  it('adds days, and keeps the time', () => {
    const first = moveChange(at(), 0, 1)!
    const second = moveChange(at(), 0, 1)!
    expect(combineChanges(at(), first, second)).toEqual({ start: 540, moved: 0, days: 2 })
  })

  it('is nothing when the second move undoes the first', () => {
    const first = moveChange(at(), 60)!
    const second = moveChange(at(), -60)!
    expect(combineChanges(at(), first, second)).toBeNull()
  })

  it('adds a second resize to the first', () => {
    const first = resizeChange(at(), 30)!
    const second = resizeChange(at(), 15)!
    expect(combineChanges(at(), first, second)).toEqual({ length: 105 })
  })

  it('keeps a move and a resize together', () => {
    const moved = moveChange(at(), 60)!
    const resized = resizeChange(at(), 30)!
    expect(combineChanges(at(), moved, resized)).toEqual({ start: 600, moved: 60, length: 90 })
  })

  it('takes the later pane', () => {
    expect(combineChanges(at(), { pane: 1 }, { pane: 0 })).toEqual({ pane: 0 })
  })
})

describe('planChange for a one-time block', () => {
  it('moves its start and end together', () => {
    expect(planChange(at(), moveChange(at(), 60)!, 'all')).toEqual({
      kind: 'block',
      id: 'b',
      changes: { start_time: '10:00', end_time: '11:00', end_date: '2026-12-07' },
    })
  })

  it('ends on the next day when moved past midnight', () => {
    expect(planChange(at(), moveChange(at(), 14 * 60)!, 'all')).toMatchObject({
      changes: { start_time: '23:00', end_time: '00:00', end_date: '2026-12-08' },
    })
  })

  it('leaves a block without an end that way when moved, and gives it one when resized', () => {
    const open = at({ end_time: null, end_date: null })

    expect(planChange(open, moveChange(open, 60)!, 'all')).toMatchObject({
      changes: { start_time: '10:00' },
    })
    expect(planChange(open, moveChange(open, 60)!, 'all')).not.toHaveProperty('changes.end_time')
    expect(planChange(open, resizeChange(open, 30)!, 'all')).toMatchObject({
      changes: { start_time: '09:00', end_time: '10:00' },
    })
  })

  it('moves an overnight block from its second day', () => {
    const night = at(
      { start_time: '22:00:00', end_time: '06:00:00', end_date: '2026-12-08' },
      '2026-12-08',
    )

    expect(planChange(night, moveChange(night, 60)!, 'all')).toMatchObject({
      changes: { start_time: '23:00', end_time: '07:00', end_date: '2026-12-08' },
    })
  })

  it('saves a new column', () => {
    expect(planChange(at(), { pane: 1 }, 'all')).toEqual({
      kind: 'block',
      id: 'b',
      changes: { pane_position: 1 },
    })
  })
})

describe('planChange for a repeating block', () => {
  const day = () => at(daily, '2026-12-09')

  it('changes this one on its own', () => {
    expect(planChange(day(), moveChange(day(), 60)!, 'one')).toEqual({
      kind: 'occurrence',
      id: 'b',
      slot: { on: '2026-12-09', at: '00:00' },
      changes: { start_time: '10:00', duration_minutes: 60 },
    })
  })

  it('changes this and future from that day', () => {
    expect(planChange(day(), moveChange(day(), 60)!, 'future')).toEqual({
      kind: 'series',
      id: 'b',
      fromDay: '2026-12-09',
      changes: { time: { start: '10:00', end: '11:00', endDays: 0 } },
    })
  })

  it('changes all', () => {
    expect(planChange(day(), resizeChange(day(), 60)!, 'all')).toMatchObject({
      fromDay: null,
      changes: { time: { start: '09:00', end: '11:00', endDays: 0 } },
    })
  })

  it('keeps the series time when only the column changes', () => {
    expect(planChange(day(), { pane: 1 }, 'all')).toEqual({
      kind: 'series',
      id: 'b',
      fromDay: null,
      changes: { pane: 1 },
    })
  })

  it('resizes the series from its own time, not a day that was moved', () => {
    const moved = at(
      {
        ...daily,
        occurrences: [
          { occurs_on: '2026-12-09', occurs_at: '00:00:00', start_time: '15:00:00' },
        ] as Block['occurrences'],
      },
      '2026-12-09',
    )

    expect(planChange(moved, resizeChange(moved, 30)!, 'all')).toMatchObject({
      changes: { time: { start: '09:00', end: '10:30' } },
    })
  })

  it('moves an hourly series by the same amount', () => {
    const noon = placementsOnDay(
      {
        ...base,
        start_time: '08:00:00',
        end_time: '08:15:00',
        recurrence_kind: 'schedule',
        recurrence_rule: 'FREQ=HOURLY;INTERVAL=4',
      },
      '2026-12-09',
      30,
    )[3]!

    expect(planChange(noon, moveChange(noon, 30)!, 'all')).toMatchObject({
      changes: { time: { start: '08:30', end: '08:45' } },
    })
  })
})
