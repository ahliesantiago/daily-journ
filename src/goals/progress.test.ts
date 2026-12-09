import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import type { ChecklistItem } from '@/data/goals'
import { rangeProgress, stepsDone } from './progress'

const block = (id: string, changes: object = {}) =>
  ({
    id,
    title: id,
    type_id: 'tasks',
    habit_direction: null,
    auto_completes: false,
    start_date: '2026-12-01',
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
    occurrences: [],
    ...changes,
  }) as unknown as Block

const step = (done: boolean) => ({ done }) as ChecklistItem

describe('steps', () => {
  it('count the checklist and linked one-time blocks, leaving out cancelled ones', () => {
    expect(
      stepsDone(
        [step(true), step(false)],
        [
          block('done', { status: 'completed' }),
          block('open'),
          block('dropped', { status: 'cancelled' }),
          // Habits and repeats never finish, so they aren't steps
          block('habit', { habit_direction: 'positive', status: 'completed' }),
          block('weekly', { recurrence_kind: 'schedule', recurrence_rule: 'FREQ=WEEKLY' }),
        ],
      ),
    ).toEqual({ done: 2, total: 4 })
  })

  it('count an event as done once it is over', () => {
    const event = block('talk', { auto_completes: true, start_date: '2026-12-01' })

    expect(stepsDone([], [event], new Date(2026, 11, 5))).toEqual({ done: 1, total: 1 })
  })
})

describe('over a range', () => {
  const context = {
    today: '2026-12-10',
    weekStartsOn: 'monday' as const,
    defaultDuration: 30,
    progress: [],
    habitType: 'habits',
  }
  const row = (occurs_on: string, status: string) => ({
    occurs_on,
    occurs_at: '00:00:00',
    added: false,
    removed: false,
    status,
    moved_to: null,
  })

  it('adds up time spent, and gives each habit its rate and streaks', () => {
    const stretch = block('stretch', {
      type_id: 'habits',
      habit_direction: 'positive',
      start_date: '2026-12-01',
      start_time: '07:00:00',
      end_time: '07:20:00',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
      repeat_until: '2026-12-04',
      occurrences: [
        row('2026-12-01', 'completed'),
        row('2026-12-02', 'skipped'),
        row('2026-12-03', 'completed'),
        row('2026-12-04', 'completed'),
      ],
    })
    const report = block('report', {
      start_date: '2026-12-02',
      start_time: '10:00:00',
      end_time: '11:30:00',
      status: 'completed',
    })

    const { minutes, habits } = rangeProgress(
      [stretch, report],
      '2026-11-01',
      {
        first: '2026-12-01',
        end: '2026-12-10',
      },
      context,
    )

    expect(minutes).toBe(3 * 20 + 90)
    expect(habits).toHaveLength(1)
    expect(habits[0]!.summary).toMatchObject({ done: 3, skipped: 1, rate: 0.75 })
    expect(habits[0]!.streak).toEqual({ current: 2, best: 2 })
  })

  it('counts the days a habit without a schedule was done', () => {
    const tidy = block('tidy', {
      type_id: 'habits',
      habit_direction: 'positive',
      recurrence_kind: 'general',
      start_date: null,
      occurrences: [
        { ...row('2026-12-03', 'completed'), added: true, occurs_at: '00:00:01' },
        { ...row('2026-11-03', 'completed'), added: true, occurs_at: '00:00:01' },
      ],
    })

    const [habit] = rangeProgress(
      [tidy],
      '2026-11-01',
      { first: '2026-12-01', end: '2026-12-10' },
      context,
    ).habits

    expect(habit!.summary.done).toBe(1)
    expect(habit!.streak).toBeNull()
  })
})
