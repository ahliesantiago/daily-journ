import { describe, expect, it } from 'vitest'
import { placementsOnDay } from '@/calendar/occurrences'
import type { Block } from '@/data/blocks'
import {
  canMove,
  newInstance,
  offers,
  periodOf,
  placed,
  progressText,
  returning,
  ruleInstance,
} from './plan'

const day = '2026-12-07'

const block = (id: string, changes: object = {}) =>
  ({
    id,
    type_id: 'tasks',
    parent_id: null,
    start_date: null,
    end_date: null,
    start_time: null,
    end_time: null,
    status: null,
    pane_position: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    times_per_period: null,
    period: null,
    ...changes,
  }) as unknown as Block

const dated = { start_date: day, end_date: day, start_time: '09:00:00', end_time: '10:00:00' }
const weekly = { ...dated, recurrence_kind: 'schedule', recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO' }
const water = { recurrence_kind: 'per_period', times_per_period: 8, period: 'day' }
const added = (changes: object) =>
  ({
    occurrences: [
      {
        occurs_on: day,
        occurs_at: '00:00:01',
        added: true,
        moved_to: null,
        start_time: null,
        duration_minutes: null,
        status: null,
        pane_position: null,
        ...changes,
      },
    ],
  }) as unknown as Partial<Block>

const ids = (list: { block: Block }[]) => list.map((offer) => offer.block.id)

describe('what is on offer', () => {
  it('is repeating blocks that have not ended, and one-time blocks waiting for a date', () => {
    const all = [
      block('undated'),
      block('postponed', { start_time: '09:00:00', end_time: '10:00:00' }),
      block('dated', dated),
      block('done', { status: 'completed' }),
      block('weekly', weekly),
      block('ended', { ...weekly, repeat_until: '2026-12-01' }),
      block('water', water),
    ]

    expect(ids(offers(all, [], day, 'habits', 30))).toEqual([
      'undated',
      'postponed',
      'weekly',
      'water',
    ])
  })

  it('includes habits dated on other days, until they are on this one', () => {
    const habit = block('habit', { ...dated, type_id: 'habits' })

    expect(ids(offers([habit], [], '2026-12-09', 'habits', 30))).toEqual(['habit'])
    expect(ids(offers([habit], [], day, 'habits', 30))).toEqual([])
  })

  it('says where a block already is on the day, saved days included', () => {
    const plain = block('water', water)
    const withDay = block('water', { ...water, ...added({ start_time: '08:00:00' }) })

    expect(offers([plain], [withDay], day, undefined, 30)[0]!.here).toHaveLength(1)
    expect(offers([plain], [], day, undefined, 30)[0]!.here).toHaveLength(0)
  })
})

describe('instances added by hand', () => {
  it('land on their day, with a time or without one', () => {
    const untimed = block('w', { ...water, ...added({}) })
    const timed = block('w', { ...water, ...added({ start_time: '08:00:00' }) })

    expect(placementsOnDay(untimed, day, 30)[0]).toMatchObject({
      kind: 'unfixed',
      slot: { on: day, at: '00:00:01', added: true },
    })
    expect(placementsOnDay(timed, day, 45)[0]).toMatchObject({
      kind: 'timed',
      startMinutes: 480,
      endMinutes: 525,
    })
    expect(placementsOnDay(timed, '2026-12-08', 30)).toEqual([])
  })

  it('sit beside the instance the repeat rule gives', () => {
    const gym = block('g', { ...weekly, ...added({ start_time: '18:00:00' }) })

    expect(placementsOnDay(gym, day, 30).map((item) => item.startMinutes)).toEqual([540, 1080])
  })

  it('can give one day of a series without times a time', () => {
    const chore = block('c', {
      start_date: day,
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
      occurrences: [
        {
          occurs_on: day,
          occurs_at: '00:00:00',
          added: false,
          moved_to: null,
          start_time: '07:00:00',
          duration_minutes: null,
        },
      ],
    })

    expect(placementsOnDay(chore, day, 30)[0]).toMatchObject({ kind: 'timed', startMinutes: 420 })
  })
})

describe('placing a one-time block', () => {
  it('lasts the default duration from where it is put', () => {
    expect(placed(block('a'), { day, time: '14:00' }, 45, 'UTC')).toEqual({
      start_date: day,
      start_time: '14:00',
      end_date: day,
      end_time: '14:45',
      time_zone: 'UTC',
    })
  })

  it('keeps the length a postponed block remembers, across midnight too', () => {
    const night = block('a', { start_time: '22:00:00', end_time: '06:00:00' })

    expect(placed(night, { day, time: '23:00' }, 30, 'UTC')).toMatchObject({
      end_date: '2026-12-08',
      end_time: '07:00',
    })
  })

  it('has a date and no time without one', () => {
    expect(placed(block('a', dated), { day, time: null }, 30, 'UTC')).toEqual({
      start_date: day,
      end_date: null,
      start_time: null,
      end_time: null,
      time_zone: null,
    })
  })

  it('brings back the sub-blocks postponed with it, in the same places', () => {
    const parent = block('p', { start_time: '07:00:00', end_time: '09:00:00' })
    const child = (id: string, start: string, end: string) =>
      block(id, { parent_id: 'p', start_time: start, end_time: end })
    const subs = [child('in', '07:30:00', '08:00:00'), child('out', '20:00:00', '21:00:00')]

    expect(returning(parent, subs, { day, time: '10:00' }, 30, 'UTC')).toEqual([
      { id: 'in', changes: expect.objectContaining({ start_date: day, start_time: '10:30' }) },
    ])
    expect(returning(parent, subs, { day, time: null }, 30, 'UTC')[0]!.changes).toMatchObject({
      start_date: day,
      start_time: null,
    })
  })
})

describe('placing a repeating block', () => {
  const offer = (item: Block) => ({ block: item, here: placementsOnDay(item, day, 30) })

  it('has an instance to move when its rule already puts it on the day', () => {
    const instance = ruleInstance(offer(block('g', weekly)))!

    expect(instance).toBeDefined()
    expect(canMove(instance, { day, time: '18:00' })).toBe(true)
    // A time can't be taken from a day of a series
    expect(canMove(instance, { day, time: null })).toBe(false)
  })

  it('has none when it was only added by hand, or repeats within the day', () => {
    expect(ruleInstance(offer(block('w', { ...water, ...added({}) })))).toBeUndefined()
    const hourly = { ...weekly, recurrence_rule: 'FREQ=HOURLY;INTERVAL=4' }
    expect(ruleInstance(offer(block('h', hourly)))).toBeUndefined()
  })

  it('takes its own length to a new instance', () => {
    expect(newInstance(block('g', weekly), { day, time: '18:00' })).toEqual({
      startTime: '18:00',
      duration: 60,
    })
    expect(newInstance(block('w', water), { day, time: '18:00' }).duration).toBeNull()
    expect(newInstance(block('g', weekly), { day, time: null }).duration).toBeNull()
  })

  it('counts how many are planned in its period', () => {
    const rows = [
      { block_id: 'w', occurs_on: day, moved_to: null },
      { block_id: 'w', occurs_on: '2026-12-09', moved_to: null },
      { block_id: 'other', occurs_on: day, moved_to: null },
    ]

    expect(progressText(block('w', water), rows, day, 'monday')).toBe('1 of 8 planned this day')
    expect(progressText(block('w', { ...water, period: 'week' }), rows, day, 'monday')).toBe(
      '2 of 8 planned this week',
    )
    expect(progressText(block('a'), rows, day, 'monday')).toBe('')
    expect(periodOf(block('w', { period: 'month' }), day, 'monday')).toEqual({
      first: '2026-12-01',
      last: '2026-12-31',
    })
  })
})
