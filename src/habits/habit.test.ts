import { describe, expect, it } from 'vitest'
import type { Block, Progress } from '@/data/blocks'
import {
  amountFor,
  describeAmount,
  dueOn,
  meetsRule,
  overLimit,
  progressWindow,
  reached,
  shortAmount,
  standing,
  timesOnDay,
  trackingOf,
} from './habit'

const day = '2026-12-09'

const habit = (changes: object = {}) =>
  ({
    id: 'h',
    type_id: 'habits',
    habit_direction: 'positive',
    start_date: null,
    end_date: null,
    start_time: null,
    end_time: null,
    status: null,
    pane_position: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    completion_kind: 'simple',
    goal_amount: null,
    goal_unit: null,
    times_per_period: null,
    period: null,
    ...changes,
  }) as unknown as Block

const goal = { completion_kind: 'goal', goal_amount: 10, goal_unit: 'minutes' }
const weekly = { recurrence_kind: 'per_period', times_per_period: 3, period: 'week' }
const kick = { habit_direction: 'negative' }
const log = (logged_on: string, amount: number, block_id = 'h'): Progress => ({
  block_id,
  logged_on,
  amount,
})

describe('what is counted', () => {
  it('is a goal by the day', () => {
    expect(trackingOf(habit(goal), 'habits')).toEqual({
      target: 10,
      unit: 'minutes',
      period: 'day',
      negative: false,
    })
  })

  it('is the times per period', () => {
    expect(trackingOf(habit(weekly), 'habits')).toMatchObject({ target: 3, period: 'week' })
  })

  it('is every occurrence of a habit to kick, with a goal as its limit', () => {
    expect(trackingOf(habit(kick), 'habits')).toMatchObject({ target: null, negative: true })
    expect(trackingOf(habit({ ...kick, ...goal }), 'habits')).toMatchObject({
      target: 10,
      negative: true,
    })
  })

  it('is nothing for a block that is simply completed', () => {
    expect(trackingOf(habit(), 'habits')).toBeNull()
    // A direction only means something for habits
    expect(trackingOf(habit({ ...kick, type_id: 'tasks' }), 'habits')).toBeNull()
  })
})

describe('amounts', () => {
  const rows = [log('2026-12-07', 1), log(day, 0.1), log(day, 0.2, 'other'), log('2026-12-02', 5)]

  it('add up over the day, week or month', () => {
    expect(amountFor('h', rows, 'day', day, 'monday')).toBe(0.1)
    expect(amountFor('h', rows, 'week', day, 'monday')).toBe(1.1)
    expect(amountFor('h', rows, 'month', day, 'monday')).toBe(6.1)
  })

  it('are read for a window that covers every period', () => {
    expect(progressWindow('2026-12-01', '2026-12-01', 'monday')).toEqual({
      first: '2026-11-30',
      last: '2026-12-31',
    })
    expect(progressWindow('2026-12-31', '2026-12-31', 'monday')).toEqual({
      first: '2026-12-01',
      last: '2027-01-03',
    })
  })

  it('are described against their goal or limit', () => {
    const toward = trackingOf(habit(goal), 'habits')!
    const limited = trackingOf(habit({ ...kick, ...goal }), 'habits')!

    expect(describeAmount(4, toward)).toBe('4 of 10 minutes today')
    expect(describeAmount(2, trackingOf(habit(kick), 'habits')!)).toBe('2 times today')
    expect(describeAmount(12, limited)).toBe('12 minutes today, limit 10')
    expect(reached(10, toward)).toBe(true)
    expect(reached(10, limited)).toBe(false)
    expect(overLimit(10, limited)).toBe(false)
    expect(overLimit(11, limited)).toBe(true)
    expect(shortAmount(4, toward)).toBe('4/10')
    expect(shortAmount(2, limited)).toBe('×2')
  })
})

describe('habits of a day', () => {
  it('are the ones falling on it, without a set day, or recorded on it', () => {
    const monday = {
      start_date: '2026-12-07',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
    }
    expect(dueOn(habit(monday), '2026-12-14', [])).toBe(true)
    expect(dueOn(habit(monday), day, [])).toBe(false)
    expect(dueOn(habit(monday), day, [log(day, 1)])).toBe(true)
    expect(dueOn(habit(weekly), day, [])).toBe(true)
    expect(dueOn(habit({ recurrence_kind: 'general' }), day, [])).toBe(true)
    expect(dueOn(habit(), day, [])).toBe(true)
    expect(dueOn(habit({ status: 'completed' }), day, [])).toBe(false)
    expect(dueOn(habit({ ...weekly, start_date: '2027-01-01' }), day, [])).toBe(false)
    expect(dueOn(habit({ ...weekly, repeat_until: '2026-12-01' }), day, [])).toBe(false)
  })

  const done = (...days: string[]) => ({
    occurrences: days.map((occurs_on) => ({
      occurs_on,
      occurs_at: '00:00:01',
      added: true,
      status: 'completed',
    })),
  })
  const stands = (changes: object, progress: Progress[] = []) =>
    standing(habit(changes), day, progress, 'habits', 'monday')

  it('are done by their status or by reaching their count', () => {
    const water = { recurrence_kind: 'per_period', times_per_period: 8, period: 'day' }

    expect(stands({ status: 'completed' }).done).toBe(true)
    expect(stands(water, [log(day, 8)]).done).toBe(true)
    expect(stands(water, [log(day, 7)]).done).toBe(false)
  })

  it('count a record for each time, over a week or month', () => {
    const twice = done('2026-12-07', '2026-12-08')

    expect(stands({ ...weekly, ...twice })).toMatchObject({ amount: 2, done: false })
    expect(stands({ ...weekly, ...done('2026-12-07', '2026-12-08', '2026-12-10') })).toMatchObject({
      amount: 3,
      done: true,
      // Nothing was recorded on this day itself
      ticked: false,
    })
    // The week before doesn't count, and neither do amounts
    expect(stands({ ...weekly, ...done('2026-12-01') }, [log(day, 5)]).amount).toBe(0)
  })

  it('count a day done twice once toward the week, unless every time counts', () => {
    const twiceMonday = done('2026-12-07', '2026-12-07', '2026-12-08')

    expect(stands({ ...weekly, ...twiceMonday }).amount).toBe(2)
    expect(stands({ ...weekly, ...twiceMonday, counts_by: 'instance' })).toMatchObject({
      amount: 3,
      done: true,
    })
  })

  it('without a set schedule are done on the days they have a record', () => {
    const general = { recurrence_kind: 'general' }

    expect(stands(general)).toMatchObject({ records: true, done: false, ticked: false })
    expect(stands({ ...general, ...done(day) })).toMatchObject({ done: true, ticked: true })
    expect(stands({ ...general, ...done('2026-12-08') }).done).toBe(false)
  })

  it('keep an amount for goals with a unit, and for habits to kick', () => {
    expect(stands({ ...weekly, ...goal }).records).toBe(false)
    expect(stands({ recurrence_kind: 'general', ...kick }).records).toBe(false)
  })

  /** A habit every day at 8, with instances at the given times added on the day */
  const daily = (planned: string | null, ...added: [string, string | null][]) => ({
    start_date: '2026-12-01',
    start_time: '08:00:00',
    end_time: '08:30:00',
    recurrence_kind: 'schedule',
    recurrence_rule: 'FREQ=DAILY',
    occurrences: [
      { occurs_on: day, occurs_at: '00:00:00', status: planned },
      ...added.map(([at, status]) => ({ occurs_on: day, occurs_at: at, added: true, status })),
    ],
  })

  it('are done for the day by any of their instances', () => {
    expect(stands(daily(null, ['18:00:00', null]))).toMatchObject({ done: false, times: 0 })
    expect(stands(daily(null, ['18:00:00', 'completed']))).toMatchObject({
      done: true,
      ticked: true,
      times: 1,
    })
    expect(stands(daily('completed', ['18:00:00', 'completed'])).times).toBe(2)
  })

  it('show how many times they were done, once it is more than once', () => {
    const count = (changes: object) => timesOnDay(habit(changes), day, null)

    expect(count(daily('completed'))).toBe('')
    expect(count(daily('completed', ['12:00:00', 'completed'], ['18:00:00', 'completed']))).toBe(
      '3/1',
    )
    expect(count({ recurrence_kind: 'general', ...done(day, day) })).toBe('2/1')
    // Daily goals show their own count
    const minutes = trackingOf(habit(goal), 'habits')
    expect(
      timesOnDay(
        habit({ ...goal, ...daily('completed', ['18:00:00', 'completed']) }),
        day,
        minutes,
      ),
    ).toBe('')
  })

  it('with a daily goal are done by the goal, not by one instance', () => {
    const one = { ...goal, ...daily('completed', ['18:00:00', null]) }

    expect(stands(one).done).toBe(false)
    expect(stands(one, [log(day, 10)]).done).toBe(true)
    // Every instance done marks the day, as one did when there was only one
    expect(stands({ ...goal, ...daily('completed', ['18:00:00', 'completed']) }).done).toBe(true)
    expect(stands({ ...goal, ...daily('completed') }).done).toBe(true)
  })

  it('done so many times a day are marked on their standing place', () => {
    const water = { recurrence_kind: 'per_period', times_per_period: 3, period: 'day' }
    const instance = { occurs_on: day, occurs_at: '12:00:00', added: true, status: 'completed' }
    const place = (status: string | null) => ({
      occurs_on: day,
      occurs_at: '00:00:00',
      status,
    })
    const on = (...occurrences: object[]) => ({ ...water, start_date: '2026-12-01', occurrences })

    expect(stands(on(instance)).done).toBe(false)
    expect(stands(on(instance), [log(day, 3)]).done).toBe(true)
    expect(stands(on(instance, place('completed'))).done).toBe(true)
  })

  it('complete their parent by its rule, leaving set-aside ones out', () => {
    const done = { done: true, setAside: false }
    const open = { done: false, setAside: false }
    const skipped = { done: false, setAside: true }

    expect(meetsRule('all', [done, open])).toBe(false)
    expect(meetsRule('any', [done, open])).toBe(true)
    expect(meetsRule('all', [done, skipped])).toBe(true)
    expect(meetsRule('all', [skipped])).toBeNull()
    expect(meetsRule('any', [])).toBeNull()
  })
})
