import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { canComplete, instantOf, planReminders } from './reminders'

const base = {
  id: 'b',
  title: 'Dentist',
  start_date: '2026-12-11',
  end_date: null,
  start_time: '09:00:00',
  end_time: null,
  time_zone: 'UTC',
  recurrence_kind: 'none',
  recurrence_rule: null,
  repeat_until: null,
  pane_position: null,
  status: null,
  parent_id: null,
  completion_kind: 'simple',
  ask_rating: false,
  habit_direction: null,
  auto_completes: false,
  reminder_off: false,
  remind_before: null,
  remind_at: null,
} as unknown as Block

const block = (changes: Partial<Block> = {}): Block => ({ ...base, ...changes })

const now = new Date('2026-12-11T06:00:00Z')
const options = { today: '2026-12-11', now, leadMinutes: 10, defaultDuration: 30 }

const plan = (list: Block[], at = options) => planReminders(list, at).planned

/** The moment a time of day happens on the device */
const local = (day: string, time: string) => new Date(`${day}T${time}:00`).toISOString()

describe('planReminders', () => {
  it('reminds the default time before a timed block, and opens it on its day', () => {
    const [reminder] = plan([block()])
    expect(reminder).toMatchObject({
      block_id: 'b',
      occurs_on: null,
      occurs_at: null,
      title: 'Dentist',
      send_at: '2026-12-11T08:50:00.000Z',
      url: '/calendar?view=daily&date=2026-12-11&block=b',
      can_complete: true,
    })
    expect(reminder!.body).toMatch(/^Today at 9:00/)
  })

  it('takes a block’s own lead time, up to two weeks ahead', () => {
    expect(plan([block({ remind_before: 60 })])[0]!.send_at).toBe('2026-12-11T08:00:00.000Z')
    const later = block({ start_date: '2026-12-20', remind_before: 2 * 24 * 60 })
    const [reminder] = plan([later])
    expect(reminder!.send_at).toBe('2026-12-18T09:00:00.000Z')
    expect(reminder!.body).toMatch(/^\w{3}, Dec 20 at 9:00/)
  })

  it('says tomorrow for a block the day after its reminder', () => {
    const early = block({ start_date: '2026-12-12', remind_before: 24 * 60 })
    expect(plan([early])[0]!.body).toMatch(/^Tomorrow at 9:00/)
  })

  it('skips blocks turned off, done, or already past their reminder', () => {
    expect(plan([block({ reminder_off: true })])).toEqual([])
    expect(plan([block({ status: 'completed' })])).toEqual([])
    expect(plan([block({ start_time: '06:05:00' })])).toEqual([])
  })

  it('plans only the next two weeks', () => {
    // Two weeks from now is 6:00 on Dec 25
    expect(plan([block({ start_date: '2026-12-25', start_time: '06:05:00' })])).toHaveLength(1)
    expect(plan([block({ start_date: '2026-12-25' })])).toEqual([])
  })

  it('reminds a block without a time only at its own time of day', () => {
    // Tomorrow, so it's still ahead in any time zone
    const untimed = { start_date: '2026-12-12', start_time: null, time_zone: null }
    expect(plan([block(untimed)])).toEqual([])

    const [reminder] = plan([block({ ...untimed, remind_at: '08:15:00' })])
    expect(reminder!.send_at).toBe(local('2026-12-12', '08:15'))
    expect(reminder!.body).toBe('Today')
  })

  it('reminds a block lasting several days once, on its first', () => {
    const days = block({
      start_date: '2026-12-12',
      start_time: null,
      end_date: '2026-12-15',
      remind_at: '08:00:00',
    })
    expect(plan([days])).toHaveLength(1)
  })

  it('reminds each day of a repeating block, telling the days apart', () => {
    const daily = block({ recurrence_kind: 'schedule', recurrence_rule: 'FREQ=DAILY' })
    const planned = plan([daily])
    expect(planned).toHaveLength(14)
    expect(planned[0]).toMatchObject({ occurs_on: '2026-12-11', occurs_at: '00:00:00' })
    expect(planned[1]).toMatchObject({ occurs_on: '2026-12-12', occurs_at: '00:00:00' })
  })

  it('leaves out a day completed on its own', () => {
    const daily = block({
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
      occurrences: [
        { occurs_on: '2026-12-11', occurs_at: '00:00:00', status: 'completed', added: false },
      ] as Block['occurrences'],
    })
    expect(plan([daily])[0]!.occurs_on).toBe('2026-12-12')
  })

  it('lists the open days, including ones whose reminder has passed', () => {
    const daily = block({
      start_date: '2026-12-01',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
    })
    const { open } = planReminders([daily, block({ id: 'one', start_time: '06:01:00' })], options)
    expect(open).toContain('b 2026-12-10 00:00:00')
    expect(open).toContain('b 2026-12-11 00:00:00')
    expect(open).toContain('one')
  })

  it('plans in the block’s own time zone', () => {
    const [reminder] = plan([block({ time_zone: 'America/New_York' })])
    // 9:00 in New York in winter is 14:00 UTC
    expect(reminder!.send_at).toBe('2026-12-11T13:50:00.000Z')
  })
})

describe('instantOf', () => {
  it('follows daylight saving', () => {
    const summer = new Date(Date.UTC(2026, 6, 1, 9, 0))
    expect(instantOf(summer, 'America/New_York').toISOString()).toBe('2026-07-01T13:00:00.000Z')
  })

  it('falls back to the device for a zone it doesn’t know', () => {
    const wall = new Date(Date.UTC(2026, 11, 11, 9, 0))
    expect(instantOf(wall, 'Nowhere/Else').toISOString()).toBe(local('2026-12-11', '09:00'))
  })
})

describe('canComplete', () => {
  it('needs a block that completes with a tap', () => {
    expect(canComplete(block(), [])).toBe(true)
    expect(canComplete(block({ ask_rating: true }), [])).toBe(false)
    expect(canComplete(block({ completion_kind: 'goal' }), [])).toBe(false)
    expect(canComplete(block({ auto_completes: true }), [])).toBe(false)
    expect(canComplete(block({ habit_direction: 'negative' }), [])).toBe(false)
    expect(canComplete(block({ parent_id: 'p' }), [])).toBe(false)
    expect(canComplete(block(), [block({ id: 'child', parent_id: 'b' })])).toBe(false)
  })
})
