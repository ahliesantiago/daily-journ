import { describe, expect, it } from 'vitest'
import type { Block, Progress } from '@/data/blocks'
import {
  joinParts,
  occasionsOf,
  perDay,
  shapeOf,
  statsOf,
  streaks,
  summarize,
  type Context,
  type Occasion,
} from './engine'
import { bucketsFor, ratesPerBucket } from './buckets'
import { rangeFor, shiftAnchor } from './range'

const base = {
  id: 'b',
  title: 'Block',
  type_id: 'habits',
  habit_direction: 'positive',
  start_date: '2026-12-01',
  end_date: null,
  start_time: null,
  end_time: null,
  status: null,
  pane_position: null,
  recurrence_kind: 'schedule',
  recurrence_rule: 'FREQ=DAILY',
  repeat_until: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  times_per_period: null,
  period: null,
  occurrences: [],
} as unknown as Block

const block = (changes: object = {}) => ({ ...base, ...changes }) as Block
const row = (occurs_on: string, status: string | null, extra: object = {}) => ({
  occurs_on,
  occurs_at: '00:00:00',
  added: false,
  removed: false,
  status,
  moved_to: null,
  ...extra,
})

const context = (changes: Partial<Context> = {}): Context => ({
  today: '2026-12-10',
  weekStartsOn: 'monday',
  defaultDuration: 30,
  progress: [],
  habitType: 'habits',
  ...changes,
})

const outcomes = (found: Occasion[]) => found.map((item) => `${item.day.slice(8)}:${item.outcome}`)

describe('a habit changed from a date onward', () => {
  it('is counted as one habit, as it is now', () => {
    const before = block({
      id: 'first',
      habit_id: 'first',
      replaced_by: 'second',
      title: 'Walk',
      repeat_until: '2026-12-04',
      occurrences: [row('2026-12-03', 'completed'), row('2026-12-04', 'completed')],
    })
    const after = block({
      id: 'second',
      habit_id: 'first',
      replaced_by: null,
      title: 'Evening walk',
      start_date: '2026-12-05',
      occurrences: [row('2026-12-05', 'completed')],
    })
    const other = block({ id: 'other', habit_id: null })
    const all = [before, other, after].map((item) =>
      statsOf(item, '2026-12-01', '2026-12-09', context()),
    )

    const joined = joinParts(all)
    const walk = joined[0]!

    expect(joined.map((item) => item.block.id)).toEqual(['second', 'other'])
    expect(walk.parts.map((part) => part.id)).toEqual(['first', 'second'])
    expect(outcomes(walk.occasions)).toEqual([
      '01:missed',
      '02:missed',
      '03:done',
      '04:done',
      '05:done',
      '06:missed',
      '07:missed',
      '08:missed',
      '09:missed',
    ])
    expect(streaks(walk.occasions).best).toBe(3)
  })
})

describe('occasions', () => {
  it('count a daily habit by the day, with untouched days missed and today waiting', () => {
    const habit = block({
      occurrences: [
        row('2026-12-01', 'completed'),
        row('2026-12-02', 'skipped'),
        row('2026-12-03', 'cancelled'),
        row('2026-12-04', 'completed'),
      ],
    })

    expect(outcomes(occasionsOf(habit, '2026-12-01', '2026-12-10', context()))).toEqual([
      '01:done',
      '02:skipped',
      '03:cancelled',
      '04:done',
      '05:missed',
      '06:missed',
      '07:missed',
      '08:missed',
      '09:missed',
      '10:pending',
    ])
  })

  it('start on the day a block starts, and stop when it ends', () => {
    const habit = block({ start_date: '2026-12-05', repeat_until: '2026-12-07' })

    expect(outcomes(occasionsOf(habit, '2026-12-01', '2026-12-10', context()))).toEqual([
      '05:missed',
      '06:missed',
      '07:missed',
    ])
  })

  it('count a goal per week by the week, when it is met', () => {
    const gym = block({
      recurrence_kind: 'per_period',
      recurrence_rule: null,
      times_per_period: 2,
      period: 'week',
      start_date: null,
      occurrences: [
        row('2026-11-30', 'completed', { added: true, occurs_at: '00:00:01' }),
        row('2026-12-02', 'completed', { added: true, occurs_at: '00:00:01' }),
        row('2026-12-08', 'completed', { added: true, occurs_at: '00:00:01' }),
      ],
    })

    // The week of the 7th is still open, with one of two, and the week before began earlier
    expect(
      outcomes(occasionsOf(gym, '2026-11-30', '2026-12-10', context({ today: '2026-12-10' }))),
    ).toEqual(['06:done', '13:pending'])
  })

  it('give a block with no schedule no occasions, only the days it was done', () => {
    const read = block({
      recurrence_kind: 'general',
      recurrence_rule: null,
      occurrences: [row('2026-12-03', 'completed', { added: true }), row('2026-12-04', null)],
    })

    expect(shapeOf(read)).toBe('loose')
    expect(occasionsOf(read, '2026-12-01', '2026-12-10', context())).toEqual([])
  })

  it('count a one-time block on its day, and its time when done', () => {
    const lunch = block({
      recurrence_kind: 'none',
      recurrence_rule: null,
      status: 'completed',
      start_date: '2026-12-04',
      start_time: '12:00:00',
      end_time: '13:30:00',
      end_date: '2026-12-04',
    })

    expect(occasionsOf(lunch, '2026-12-01', '2026-12-10', context())).toEqual([
      { day: '2026-12-04', outcome: 'done', minutes: 90 },
    ])
  })

  it('count a daily goal reached by amount as done', () => {
    const water = block({
      recurrence_kind: 'per_period',
      recurrence_rule: null,
      times_per_period: 8,
      period: 'day',
    })
    const progress: Progress[] = [{ block_id: 'b', logged_on: '2026-12-02', amount: 8 }]

    expect(outcomes(occasionsOf(water, '2026-12-01', '2026-12-03', context({ progress })))).toEqual(
      ['01:missed', '02:done', '03:missed'],
    )
  })
})

describe('summaries', () => {
  const found: Occasion[] = [
    { day: '2026-12-01', outcome: 'done', minutes: 30 },
    { day: '2026-12-02', outcome: 'skipped', minutes: 0 },
    { day: '2026-12-03', outcome: 'cancelled', minutes: 0 },
    { day: '2026-12-04', outcome: 'missed', minutes: 0 },
    { day: '2026-12-05', outcome: 'done', minutes: 30 },
    { day: '2026-12-06', outcome: 'pending', minutes: 0 },
  ]

  it('count each day of a habit once, done by any of its instances', () => {
    const added = (occurs_on: string, status: string | null) =>
      row(occurs_on, status, { occurs_at: '18:00:00', added: true })
    const habit = block({
      repeat_until: '2026-12-03',
      occurrences: [
        row('2026-12-01', null),
        added('2026-12-01', 'completed'),
        row('2026-12-02', 'completed'),
        added('2026-12-02', 'completed'),
        added('2026-12-03', null),
      ],
    })

    expect(outcomes(occasionsOf(habit, '2026-12-01', '2026-12-10', context()))).toEqual([
      '01:done',
      '02:done',
      '03:missed',
    ])
  })

  it('rate done out of what was due, leaving out cancelled and open times', () => {
    expect(summarize(found, '2026-12-01', '2026-12-06')).toMatchObject({
      done: 2,
      skipped: 1,
      missed: 1,
      cancelled: 1,
      rate: 0.5,
      minutes: 60,
    })
  })

  it('have no rate when nothing was due', () => {
    expect(summarize(found, '2026-12-03', '2026-12-03').rate).toBeNull()
  })

  it('total each day for a group of blocks', () => {
    const days = perDay([{ occasions: found }] as never, '2026-12-01', '2026-12-06')

    expect(days.get('2026-12-03')).toBeUndefined()
    expect(days.get('2026-12-05')).toEqual({ day: '2026-12-05', done: 1, due: 1 })
  })
})

describe('streaks', () => {
  const run = (...outcomes: Occasion['outcome'][]) =>
    streaks(
      outcomes.map((outcome, index) => ({ day: `2026-12-0${index + 1}`, outcome, minutes: 0 })),
    )

  it('count times done in a row, and the best', () => {
    expect(run('done', 'done', 'missed', 'done', 'done', 'done')).toEqual({ current: 3, best: 3 })
    expect(run('done', 'done', 'done', 'missed', 'done')).toEqual({ current: 1, best: 3 })
  })

  it('are broken by a skip, but not by a cancelled time or an open one', () => {
    expect(run('done', 'skipped', 'done')).toEqual({ current: 1, best: 1 })
    expect(run('done', 'cancelled', 'done', 'pending')).toEqual({ current: 2, best: 2 })
  })

  it('are zero when the latest time was missed', () => {
    expect(run('done', 'done', 'missed')).toEqual({ current: 0, best: 2 })
  })
})

describe('ranges and buckets', () => {
  it('cover a week, month or year around a day', () => {
    expect(rangeFor('week', '2026-12-09', 'monday', '2026-12-10', null)).toMatchObject({
      first: '2026-12-07',
      last: '2026-12-13',
    })
    expect(rangeFor('month', '2026-12-09', 'monday', '2026-12-10', null)).toMatchObject({
      first: '2026-12-01',
      last: '2026-12-31',
    })
    expect(rangeFor('year', '2026-12-09', 'monday', '2026-12-10', null)).toMatchObject({
      first: '2026-01-01',
      last: '2026-12-31',
    })
    expect(rangeFor('all', '2026-12-09', 'monday', '2026-12-10', '2025-03-04')).toMatchObject({
      first: '2025-03-04',
      last: '2026-12-10',
    })
  })

  it('move by their own length', () => {
    expect(shiftAnchor('week', '2026-12-09', -1)).toBe('2026-12-02')
    expect(shiftAnchor('month', '2026-12-09', 1)).toBe('2027-01-09')
    expect(shiftAnchor('year', '2026-12-09', -1)).toBe('2025-12-09')
  })

  it('step by day for a month and by month for a year, with rates', () => {
    const month = rangeFor('month', '2026-12-09', 'monday', '2026-12-10', null)
    const year = rangeFor('year', '2026-12-09', 'monday', '2026-12-10', null)
    const days = new Map([
      ['2026-12-03', { day: '2026-12-03', done: 1, due: 2 }],
      ['2026-12-05', { day: '2026-12-05', done: 2, due: 2 }],
    ])

    expect(bucketsFor('month', month)).toHaveLength(31)
    expect(bucketsFor('year', year)).toHaveLength(12)
    const rates = ratesPerBucket(bucketsFor('year', year), days)
    expect(rates[11]).toMatchObject({ done: 3, due: 4, rate: 0.75 })
    expect(rates[0]!.rate).toBeNull()
  })
})
