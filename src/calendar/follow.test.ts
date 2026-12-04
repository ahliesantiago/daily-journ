import { describe, expect, it } from 'vitest'
import type { BlockInput } from '@/blocks/schemas'
import type { Block } from '@/data/blocks'
import { carried, followDrag, followForm, nextDayOf } from './follow'
import { placementsOnDay } from './occurrences'

const day = '2026-12-07'

const block = (id: string, start: string, end: string, changes: Partial<Block> = {}) =>
  ({
    id,
    title: id,
    parent_id: null,
    start_date: day,
    end_date: day,
    start_time: `${start}:00`,
    end_time: `${end}:00`,
    pane_position: null,
    status: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    ...changes,
  }) as unknown as Block

const parent = block('parent', '07:00', '09:00')
const inside = block('inside', '07:00', '07:30', { parent_id: 'parent' })
const deeper = block('deeper', '07:10', '07:20', { parent_id: 'inside' })
const evening = block('evening', '20:00', '21:00', { parent_id: 'parent' })
const stranger = block('stranger', '08:00', '08:30')
const subBlocks = [inside, deeper, evening]
const onDay = [parent, inside, deeper, evening, stranger].flatMap((item) =>
  placementsOnDay(item, day, 30),
)
const placed = (id: string) => onDay.find((item) => item.block.id === id)!
const daily = { recurrence_kind: 'schedule', recurrence_rule: 'FREQ=DAILY' }

describe('carried', () => {
  it('takes sub-blocks within the parent hours, at any depth, and nothing else', () => {
    expect(carried(placed('parent'), onDay, subBlocks).map((item) => item.block.id)).toEqual([
      'inside',
      'deeper',
    ])
  })

  it('takes nothing for a block without sub-blocks', () => {
    expect(carried(placed('stranger'), onDay, subBlocks)).toEqual([])
  })
})

describe('followDrag', () => {
  it('moves a one-time sub-block by the same amount', () => {
    expect(followDrag(placed('inside'), { moved: 90 }, 'all')).toEqual({
      kind: 'block',
      id: 'inside',
      changes: {
        start_date: day,
        start_time: '08:30',
        end_date: day,
        end_time: '09:00',
      },
    })
  })

  it('takes it into the next day when it passes midnight, with the same length', () => {
    expect(followDrag(placed('inside'), { moved: 17 * 60 + 30 }, 'all')).toMatchObject({
      changes: { start_date: '2026-12-08', start_time: '00:30', end_time: '01:00' },
    })
  })

  const repeating = () =>
    placementsOnDay(block('r', '07:00', '07:30', daily as Partial<Block>), day, 30)[0]!

  it('follows the choice made for a repeating parent', () => {
    expect(followDrag(repeating(), { moved: 60 }, 'one')).toMatchObject({
      kind: 'occurrence',
      changes: { start_time: '08:00', duration_minutes: 30 },
    })
    expect(followDrag(repeating(), { moved: 60 }, 'all')).toMatchObject({
      kind: 'series',
      fromDay: null,
      changes: { time: { start: '08:00', end: '08:30' } },
    })
  })

  it('keeps a repeating sub-block on its day', () => {
    expect(followDrag(repeating(), { moved: 20 * 60 }, 'one')).toMatchObject({
      changes: { start_time: '23:45' },
    })
  })
})

describe('followForm', () => {
  const input = (startDate: string | null, startTime: string | null) =>
    ({ startDate, startTime }) as BlockInput
  const ids = (actions: { id: string }[]) => actions.map((action) => action.id)

  it('shifts the sub-blocks within the hours by as much as the parent moved', () => {
    const actions = followForm(parent, input('2026-12-09', '08:00'), subBlocks, 30)

    expect(ids(actions)).toEqual(['inside', 'deeper'])
    expect(actions[0]).toMatchObject({
      changes: { start_date: '2026-12-09', start_time: '08:00', end_time: '08:30' },
    })
  })

  it('does nothing when the start does not change', () => {
    expect(followForm(parent, input(day, '07:00'), subBlocks, 30)).toEqual([])
  })

  it('takes the dates of those sub-blocks away with the parent', () => {
    const actions = followForm(parent, input(null, '07:00'), subBlocks, 30)

    expect(ids(actions)).toEqual(['inside', 'deeper'])
    expect(actions[0]).toMatchObject({ changes: { start_date: null, end_date: null } })
  })

  it('moves everything on the days of a parent without times', () => {
    const whole = block('parent', '00:00', '00:00', { start_time: null, end_time: null })
    const actions = followForm(whole, input('2026-12-08', null), subBlocks, 30)

    expect(ids(actions)).toEqual(['inside', 'deeper', 'evening'])
    expect(actions[2]).toMatchObject({ changes: { start_date: '2026-12-08', start_time: '20:00' } })
  })

  it('moves the day of a repeating sub-block under a one-time parent', () => {
    const habit = block('habit', '07:30', '07:45', {
      parent_id: 'parent',
      ...daily,
    } as Partial<Block>)

    expect(followForm(parent, input(day, '08:00'), [habit], 30)).toEqual([
      {
        kind: 'occurrence',
        id: 'habit',
        slot: { on: day, at: '00:00' },
        changes: { start_time: '08:30', duration_minutes: 15 },
      },
    ])
    // A single day of a repeating block can't go to another date, or lose its date
    expect(followForm(parent, input('2026-12-08', '07:00'), [habit], 30)).toEqual([])
    expect(followForm(parent, input(null, '07:00'), [habit], 30)).toEqual([])
  })

  it('moves repeating sub-blocks along with a repeating parent', () => {
    const series = block('parent', '07:00', '09:00', daily as Partial<Block>)
    const habit = block('habit', '07:30', '07:45', {
      parent_id: 'parent',
      start_date: '2026-12-01',
      end_date: '2026-12-01',
      ...daily,
    } as Partial<Block>)
    const late = block('late', '20:00', '20:15', {
      parent_id: 'parent',
      ...daily,
    } as Partial<Block>)

    expect(followForm(series, input(day, '08:00'), [habit, late, inside], 30)).toMatchObject([
      { id: 'habit', changes: { start_date: '2026-12-01', start_time: '08:30' } },
    ])
  })
})

describe('nextDayOf', () => {
  it('gives the first day from a date that a series falls on', () => {
    const weekly = block('w', '07:00', '08:00', {
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
    } as Partial<Block>)

    expect(nextDayOf(weekly, '2026-12-08')).toBe('2026-12-14')
    expect(nextDayOf(weekly, '2026-12-14')).toBe('2026-12-14')
    expect(nextDayOf({ ...weekly, repeat_until: '2026-12-10' }, '2026-12-08')).toBeNull()
  })
})
