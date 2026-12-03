import { describe, expect, it } from 'vitest'
import {
  buildRule,
  describeRecurrence,
  draftFrom,
  parseRule,
  resolveMonthDay,
  resolveWeekdays,
} from './recurrence'

const days = { weekdays: [], monthDay: 1 }

describe('recurrence rules', () => {
  it('writes rules in the iCalendar format', () => {
    expect(buildRule({ every: 1, unit: 'hour', ...days })).toBe('FREQ=HOURLY')
    expect(buildRule({ every: 3, unit: 'day', ...days })).toBe('FREQ=DAILY;INTERVAL=3')
    expect(buildRule({ every: 2, unit: 'week', weekdays: ['WE', 'MO'], monthDay: 1 })).toBe(
      'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE',
    )
    expect(buildRule({ every: 1, unit: 'month', weekdays: [], monthDay: -1 })).toBe(
      'FREQ=MONTHLY;BYMONTHDAY=-1',
    )
    expect(buildRule({ every: 1, unit: 'year', ...days })).toBe('FREQ=YEARLY')
  })

  it('reads back what it wrote', () => {
    expect(parseRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE')).toEqual({
      unit: 'week',
      every: 2,
      weekdays: ['MO', 'WE'],
      monthDay: undefined,
    })
    expect(parseRule('FREQ=MONTHLY;BYMONTHDAY=-1')).toMatchObject({ unit: 'month', monthDay: -1 })
    expect(parseRule('FREQ=SECONDLY')).toBeNull()
    expect(parseRule(null)).toBeNull()
  })

  it('starts a draft from a saved block', () => {
    const draft = draftFrom({
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=15',
      times_per_period: null,
      period: null,
      frequency_id: null,
      repeat_until: '2027-01-01',
    })

    expect(draft).toMatchObject({
      kind: 'schedule',
      every: '2',
      unit: 'month',
      monthDay: 15,
      until: '2027-01-01',
    })
    expect(draftFrom().kind).toBe('none')
  })

  it('takes the weekday and day of the month from the start date', () => {
    const draft = draftFrom()

    // 7 December 2026 is a Monday
    expect(resolveWeekdays(draft, '2026-12-07')).toEqual(['MO'])
    expect(resolveWeekdays(draft, '2026-12-13')).toEqual(['SU'])
    expect(resolveMonthDay(draft, '2026-12-07')).toBe(7)
    expect(resolveMonthDay({ ...draft, monthDay: 31 }, '2026-12-07')).toBe(31)
  })

  it('describes how a block repeats', () => {
    const block = {
      recurrence_kind: 'none',
      recurrence_rule: null,
      times_per_period: null,
      period: null,
      frequency_id: null,
      repeat_until: null,
    }
    const frequencies = [{ id: 'f', name: 'Occasionally' }]

    expect(describeRecurrence(block, frequencies)).toBe('')
    expect(
      describeRecurrence(
        { ...block, recurrence_kind: 'schedule', recurrence_rule: 'FREQ=DAILY' },
        frequencies,
      ),
    ).toBe('Every day')
    expect(
      describeRecurrence(
        { ...block, recurrence_kind: 'schedule', recurrence_rule: 'FREQ=MONTHLY;BYMONTHDAY=-1' },
        frequencies,
      ),
    ).toBe('Every month on the last day')
    expect(
      describeRecurrence(
        { ...block, recurrence_kind: 'per_period', times_per_period: 1, period: 'day' },
        frequencies,
      ),
    ).toBe('Once per day')
    expect(
      describeRecurrence({ ...block, recurrence_kind: 'general', frequency_id: 'f' }, frequencies),
    ).toBe('Occasionally')
  })
})
