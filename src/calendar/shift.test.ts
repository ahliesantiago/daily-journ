import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { moveChange, planChange } from './changes'
import { followDrag } from './follow'
import { placementsOnDay } from './occurrences'
import { scopesFor, seriesShift } from './shift'

// 7 December 2026 is a Monday
const monday = '2026-12-07'

const block = (changes: object = {}) =>
  ({
    id: 'b',
    start_date: monday,
    end_date: monday,
    start_time: '09:00:00',
    end_time: '10:00:00',
    pane_position: null,
    status: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    ...changes,
  }) as unknown as Block

const repeating = (rule: string, changes: object = {}) =>
  block({ recurrence_kind: 'schedule', recurrence_rule: rule, ...changes })

const at = (item: Block, day = monday) => placementsOnDay(item, day, 30)[0]!

/** Which repeats can take a move of some days */
const scopes = (rule: string, days: number, day = monday) => {
  const placement = at(repeating(rule), day)
  return scopesFor(placement, moveChange(placement, 0, days)!).scopes
}

describe('moving a one-time block to another day', () => {
  it('changes its dates and keeps its times', () => {
    const placement = at(block())

    expect(planChange(placement, moveChange(placement, 0, 2)!, 'all')).toEqual({
      kind: 'block',
      id: 'b',
      changes: {
        start_date: '2026-12-09',
        start_time: '09:00',
        end_date: '2026-12-09',
        end_time: '10:00',
      },
    })
  })

  it('can change the day and the time at once', () => {
    const placement = at(block())

    expect(planChange(placement, moveChange(placement, 60, -1)!, 'all')).toMatchObject({
      changes: { start_date: '2026-12-06', start_time: '10:00', end_date: '2026-12-06' },
    })
  })
})

describe('moving one day of a repeating block', () => {
  const daily = repeating('FREQ=DAILY')

  it('remembers the date it moved to', () => {
    const placement = at(daily)

    expect(planChange(placement, moveChange(placement, 0, 1)!, 'one')).toMatchObject({
      kind: 'occurrence',
      slot: { on: monday },
      changes: { moved_to: '2026-12-08', start_time: '09:00', duration_minutes: 60 },
    })
  })

  const moved = repeating('FREQ=WEEKLY;BYDAY=MO', {
    occurrences: [
      { occurs_on: monday, occurs_at: '00:00:00', moved_to: '2026-12-10', start_time: null },
    ],
  })

  it('shows on the date it moved to, and not on its own', () => {
    expect(placementsOnDay(moved, monday, 30)).toEqual([])
    expect(at(moved, '2026-12-10')).toMatchObject({
      startMinutes: 540,
      slot: { on: monday, at: '00:00' },
    })
    expect(at(moved, '2026-12-14')).toMatchObject({ slot: { on: '2026-12-14' } })
  })

  it('forgets the move when it goes back to its own date', () => {
    const placement = at(moved, '2026-12-10')

    expect(planChange(placement, moveChange(placement, 0, -3)!, 'one')).toMatchObject({
      changes: { moved_to: null },
    })
  })

  it('can come from a date far from the ones around it', () => {
    const early = repeating('FREQ=YEARLY', {
      occurrences: [{ occurs_on: monday, occurs_at: '00:00:00', moved_to: '2027-06-01' }],
    })

    expect(at(early, '2027-06-01')).toMatchObject({ slot: { on: monday } })
  })

  it('can only move alone once it has been moved', () => {
    const placement = at(moved, '2026-12-10')

    expect(scopesFor(placement, moveChange(placement, 0, 1)!)).toMatchObject({ scopes: ['one'] })
  })
})

describe('moving a series to another day', () => {
  it('changes only the weekday dragged', () => {
    expect(seriesShift(repeating('FREQ=WEEKLY;BYDAY=MO,WE'), monday, 1)).toEqual({
      rule: 'FREQ=WEEKLY;BYDAY=TU,WE',
      startShift: 0,
      dayShift: 1,
      weekday: 1,
    })
    expect(seriesShift(repeating('FREQ=WEEKLY;BYDAY=WE'), '2026-12-09', -1)).toMatchObject({
      rule: 'FREQ=WEEKLY;BYDAY=TU',
      startShift: -1,
      weekday: 3,
    })
  })

  it('changes the day of the month', () => {
    expect(seriesShift(repeating('FREQ=MONTHLY;BYMONTHDAY=7'), monday, 3)).toMatchObject({
      rule: 'FREQ=MONTHLY;BYMONTHDAY=10',
      startShift: 0,
      weekday: null,
    })
  })

  it('moves the start of a block that repeats every few days or yearly', () => {
    expect(seriesShift(repeating('FREQ=DAILY;INTERVAL=3'), monday, 1)).toMatchObject({
      rule: 'FREQ=DAILY;INTERVAL=3',
      startShift: 1,
    })
    expect(seriesShift(repeating('FREQ=YEARLY'), monday, -2)).toMatchObject({ startShift: -2 })
  })

  it('saves the new time only when it changed', () => {
    const placement = at(repeating('FREQ=WEEKLY;BYDAY=MO'))

    expect(planChange(placement, moveChange(placement, 0, 1)!, 'all')).toMatchObject({
      kind: 'shift',
      fromDay: null,
      changes: {},
    })
    expect(planChange(placement, moveChange(placement, 60, 1)!, 'future')).toMatchObject({
      kind: 'shift',
      fromDay: monday,
      changes: { time: { start: '10:00', end: '11:00' } },
    })
  })
})

describe('scopesFor', () => {
  it('offers every choice within a day, except splitting an hourly block', () => {
    const daily = at(repeating('FREQ=DAILY'))
    expect(scopesFor(daily, { moved: 60, start: 600 }).scopes).toEqual(['one', 'future', 'all'])
    const hourly = at(repeating('FREQ=HOURLY;INTERVAL=4'))
    expect(scopesFor(hourly, { moved: 60, start: 600 }).scopes).toEqual(['one', 'all'])
  })

  it('moves only one day where a series could not follow', () => {
    expect(scopes('FREQ=DAILY', 1)).toEqual(['one'])
    expect(scopes('FREQ=HOURLY;INTERVAL=4', 1)).toEqual(['one'])
    // Already repeats on Wednesdays
    expect(scopes('FREQ=WEEKLY;BYDAY=MO,WE', 2)).toEqual(['one'])
    // Skips weeks, and would leave this one
    expect(scopes('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO', 7)).toEqual(['one'])
    expect(scopes('FREQ=MONTHLY;BYMONTHDAY=7', 30)).toEqual(['one'])
  })

  it('offers the series where it can follow', () => {
    const every = ['one', 'future', 'all']
    expect(scopes('FREQ=DAILY;INTERVAL=3', 1)).toEqual(every)
    expect(scopes('FREQ=WEEKLY;BYDAY=MO,WE', 1)).toEqual(every)
    expect(scopes('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO', 3)).toEqual(every)
    expect(scopes('FREQ=MONTHLY;BYMONTHDAY=7', 3)).toEqual(every)
    expect(scopes('FREQ=YEARLY', 40)).toEqual(every)
  })

  it('cannot split a weekly block when moving back past another of its days', () => {
    expect(scopes('FREQ=WEEKLY;BYDAY=WE,FR', -3, '2026-12-11')).toEqual(['one', 'all'])
  })
})

describe('sub-blocks of a block moved to another day', () => {
  it('moves a one-time sub-block by the same days', () => {
    expect(followDrag(at(block()), { moved: 30, days: 2 }, 'all')).toMatchObject({
      changes: { start_date: '2026-12-09', start_time: '09:30' },
    })
  })

  it('moves just the one day of a repeating sub-block whose series cannot follow', () => {
    expect(followDrag(at(repeating('FREQ=DAILY')), { moved: 0, days: 1 }, 'all')).toMatchObject({
      kind: 'occurrence',
      changes: { moved_to: '2026-12-08' },
    })
  })
})
