import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { placementsOnDay } from './occurrences'

const base = {
  id: 'b',
  title: 'Block',
  start_date: '2026-12-07',
  end_date: null,
  start_time: null,
  end_time: null,
  recurrence_kind: 'none',
  recurrence_rule: null,
  repeat_until: null,
  pane_position: null,
  status: null,
} as unknown as Block

const block = (changes: Partial<Block>): Block => ({ ...base, ...changes })

/** The times a block takes on a day, as "start-end" in minutes, with timed or unfixed */
function on(changes: Partial<Block>, day: string, duration = 30) {
  return placementsOnDay(block(changes), day, duration).map(
    (placement) => `${placement.kind} ${placement.startMinutes}-${placement.endMinutes}`,
  )
}

describe('placementsOnDay', () => {
  describe('one-time blocks', () => {
    const timed = { start_time: '09:00:00', end_time: '10:30:00' }

    it('lands on its day only', () => {
      expect(on(timed, '2026-12-07')).toEqual(['timed 540-630'])
      expect(on(timed, '2026-12-06')).toEqual([])
      expect(on(timed, '2026-12-08')).toEqual([])
    })

    it('lasts the default duration without an end', () => {
      expect(on({ start_time: '09:00:00' }, '2026-12-07')).toEqual(['timed 540-570'])
      expect(on({ start_time: '09:00:00' }, '2026-12-07', 45)).toEqual(['timed 540-585'])
    })

    it('is cut at midnight on each day of an overnight block', () => {
      const overnight = { start_time: '22:00:00', end_time: '06:00:00', end_date: '2026-12-08' }

      expect(on(overnight, '2026-12-07')).toEqual(['timed 1320-1440'])
      expect(on(overnight, '2026-12-08')).toEqual(['timed 0-360'])
      expect(on(overnight, '2026-12-09')).toEqual([])
    })

    it('has no fixed schedule on every day of its dates when there are no times', () => {
      const days = { end_date: '2026-12-09' }

      expect(on(days, '2026-12-06')).toEqual([])
      expect(on(days, '2026-12-07')).toEqual(['unfixed 0-1440'])
      expect(on(days, '2026-12-09')).toEqual(['unfixed 0-1440'])
      expect(on(days, '2026-12-10')).toEqual([])
      expect(on({}, '2026-12-07')).toEqual(['unfixed 0-1440'])
      expect(on({}, '2026-12-08')).toEqual([])
    })

    it('takes its whole days, with no time, when it is all day', () => {
      const trip = { start_time: '00:00:00', end_time: '23:59:00', end_date: '2026-12-09' }

      expect(on(trip, '2026-12-06')).toEqual([])
      expect(on(trip, '2026-12-07')).toEqual(['unfixed 0-1440'])
      expect(on(trip, '2026-12-09')).toEqual(['unfixed 0-1440'])
      expect(on(trip, '2026-12-10')).toEqual([])
    })

    it('has an all-day repeat on each of its days', () => {
      const weekly = {
        start_time: '00:00:00',
        end_time: '23:59:00',
        recurrence_kind: 'schedule',
        recurrence_rule: 'FREQ=WEEKLY',
      }

      expect(on(weekly, '2026-12-14')).toEqual(['unfixed 0-1440'])
      expect(on(weekly, '2026-12-15')).toEqual([])
    })

    it('is not on any day without a date', () => {
      expect(on({ start_date: null, start_time: '09:00:00' }, '2026-12-07')).toEqual([])
    })
  })

  describe('repeating blocks', () => {
    const at = { start_time: '18:00:00', end_time: '19:00:00', recurrence_kind: 'schedule' }

    it('lands every other week on the chosen days, from its start date', () => {
      const gym = { ...at, recurrence_rule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE' } as const

      // 7 December 2026 is a Monday
      expect(on(gym, '2026-12-07')).toEqual(['timed 1080-1140'])
      expect(on(gym, '2026-12-09')).toEqual(['timed 1080-1140'])
      expect(on(gym, '2026-12-14')).toEqual([])
      expect(on(gym, '2026-12-21')).toEqual(['timed 1080-1140'])
      expect(on(gym, '2026-12-01')).toEqual([])
    })

    it('stops after the last day it repeats', () => {
      const daily = { ...at, recurrence_rule: 'FREQ=DAILY', repeat_until: '2026-12-09' } as const

      expect(on(daily, '2026-12-09')).toEqual(['timed 1080-1140'])
      expect(on(daily, '2026-12-10')).toEqual([])
    })

    it('lands on the last day of each month', () => {
      const rent = { ...at, recurrence_rule: 'FREQ=MONTHLY;BYMONTHDAY=-1' } as const

      expect(on(rent, '2026-12-31')).toEqual(['timed 1080-1140'])
      expect(on(rent, '2027-02-28')).toEqual(['timed 1080-1140'])
      expect(on(rent, '2027-02-27')).toEqual([])
    })

    it('lands several times a day when hourly', () => {
      const water = {
        start_time: '08:00:00',
        end_time: '08:10:00',
        recurrence_kind: 'schedule',
        recurrence_rule: 'FREQ=HOURLY;INTERVAL=4',
      } as const

      expect(on(water, '2026-12-08')).toEqual([
        'timed 0-10',
        'timed 240-250',
        'timed 480-490',
        'timed 720-730',
        'timed 960-970',
        'timed 1200-1210',
      ])
    })

    it('carries an overnight block into the next day', () => {
      const night = {
        start_time: '22:00:00',
        end_time: '06:00:00',
        end_date: '2026-12-08',
        recurrence_kind: 'schedule',
        recurrence_rule: 'FREQ=DAILY',
      } as const

      expect(on(night, '2026-12-10')).toEqual(['timed 0-360', 'timed 1320-1440'])
    })

    it('has no fixed schedule on its days when it has no times', () => {
      const chore = { recurrence_kind: 'schedule', recurrence_rule: 'FREQ=WEEKLY' } as const

      expect(on(chore, '2026-12-14')).toEqual(['unfixed 0-1440'])
      expect(on(chore, '2026-12-15')).toEqual([])
    })

    it('has no set day when it repeats weekly, monthly or without a schedule', () => {
      const weekly = { ...at, recurrence_kind: 'per_period', period: 'week' } as const

      expect(on(weekly, '2026-12-07')).toEqual([])
      expect(on({ ...at, recurrence_kind: 'general' }, '2026-12-07')).toEqual([])
    })

    it('has no fixed schedule every day when it is done so many times a day', () => {
      const water = {
        ...at,
        recurrence_kind: 'per_period',
        period: 'day',
        repeat_until: '2026-12-09',
      } as const

      expect(on(water, '2026-12-06')).toEqual([])
      expect(on(water, '2026-12-07')).toEqual(['unfixed 0-1440'])
      expect(on(water, '2026-12-09')).toEqual(['unfixed 0-1440'])
      expect(on(water, '2026-12-10')).toEqual([])
      expect(on({ ...water, start_date: null }, '2026-12-08')).toEqual([])
    })

    it('keeps the status of a daily count for each day', () => {
      const water = block({
        recurrence_kind: 'per_period',
        period: 'day',
        occurrences: [
          { occurs_on: '2026-12-08', occurs_at: '00:00:00', added: false, status: 'completed' },
        ] as Block['occurrences'],
      })
      const status = (day: string) => placementsOnDay(water, day, 30)[0]!.status

      expect(status('2026-12-07')).toBeNull()
      expect(status('2026-12-08')).toBe('completed')
    })

    it('keeps each landing apart', () => {
      const keys = placementsOnDay(
        block({ ...at, recurrence_rule: 'FREQ=HOURLY;INTERVAL=12' }),
        '2026-12-08',
        30,
      ).map((placement) => placement.key)

      expect(new Set(keys).size).toBe(keys.length)
    })

    it('ignores a rule it cannot read', () => {
      expect(on({ ...at, recurrence_rule: 'NOT A RULE' }, '2026-12-07')).toEqual([])
    })
  })

  describe('days that differ from the series', () => {
    const series = {
      start_time: '18:00:00',
      end_time: '19:00:00',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
    } as const
    const row = (changes: object) => ({
      occurs_on: '2026-12-08',
      occurs_at: '00:00:00',
      status: null,
      start_time: null,
      duration_minutes: null,
      pane_position: null,
      ...changes,
    })
    const first = (changes: object, day = '2026-12-08') =>
      placementsOnDay(
        block({ ...series, occurrences: [row(changes)] as Block['occurrences'] }),
        day,
        30,
      )[0]!

    it('uses the time and length saved for the day', () => {
      expect(first({ start_time: '07:00:00', duration_minutes: 90 })).toMatchObject({
        startMinutes: 420,
        endMinutes: 510,
      })
    })

    it('has the status and column saved for the day, and only that day', () => {
      const changes = { status: 'skipped', pane_position: 2 }

      expect(first(changes)).toMatchObject({ status: 'skipped', pane: 2 })
      expect(first(changes, '2026-12-09')).toMatchObject({ status: null, pane: null })
    })

    it('ignores the status of the block itself', () => {
      expect(
        placementsOnDay(block({ ...series, status: 'completed' }), '2026-12-08', 30)[0],
      ).toMatchObject({ status: null, slot: { on: '2026-12-08', at: '00:00', hourly: false } })
    })

    it('tells hourly instances apart by their time', () => {
      const hourly = placementsOnDay(
        block({
          start_time: '08:00:00',
          end_time: '08:10:00',
          recurrence_kind: 'schedule',
          recurrence_rule: 'FREQ=HOURLY;INTERVAL=4',
          occurrences: [
            row({ occurs_at: '12:00:00', status: 'completed' }),
          ] as Block['occurrences'],
        }),
        '2026-12-08',
        30,
      )

      expect(hourly.filter((item) => item.status).map((item) => item.slot?.at)).toEqual(['12:00'])
    })
  })
})

describe('days with changes of their own', () => {
  const daily = { recurrence_kind: 'schedule', recurrence_rule: 'FREQ=DAILY' } as const
  const saved = (changes: object) =>
    [
      { occurs_on: '2026-12-08', occurs_at: '00:00:00', added: false, ...changes },
    ] as unknown as Block['occurrences']
  const on = (changes: Partial<Block>, day: string) => placementsOnDay(block(changes), day, 30)

  it('leaves out a deleted day', () => {
    const series = { ...daily, occurrences: saved({ removed: true }) }

    expect(on(series, '2026-12-08')).toEqual([])
    expect(on(series, '2026-12-09')).toHaveLength(1)
  })

  it('gives a day its own details, and keeps the series beside them', () => {
    const series = { ...daily, occurrences: saved({ overrides: { title: 'Long run' } }) }
    const [day] = on(series, '2026-12-08')

    expect(day!.block.title).toBe('Long run')
    expect(day!.series!.title).toBe('Block')
    expect(day!.changed).toBe(true)
    expect(on(series, '2026-12-09')[0]!.block.title).toBe('Block')
  })

  it('can take the time off one day', () => {
    const series = {
      ...daily,
      start_time: '09:00:00',
      occurrences: saved({ overrides: { no_time: true } }),
    }

    expect(on(series, '2026-12-08')[0]!.kind).toBe('unfixed')
    expect(on(series, '2026-12-09')[0]!.kind).toBe('timed')
  })

  it('can move or time one day of a daily count', () => {
    const water = {
      recurrence_kind: 'per_period',
      period: 'day',
      occurrences: saved({ moved_to: '2026-12-10', start_time: '10:00:00' }),
    } as const

    expect(on(water, '2026-12-08')).toEqual([])
    expect(on(water, '2026-12-10').map((item) => item.kind)).toEqual(['unfixed', 'timed'])
  })
})
