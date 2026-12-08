import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { backlogOf } from './backlog'

const today = '2026-12-09'

const block = (id: string, changes: object = {}) =>
  ({
    id,
    title: id,
    habit_direction: null,
    auto_completes: false,
    start_date: '2026-12-07',
    end_date: null,
    start_time: null,
    end_time: null,
    status: null,
    pane_position: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    occurrences: [],
    ...changes,
  }) as unknown as Block

const daily = (id: string, changes: object = {}) =>
  block(id, {
    start_date: '2026-12-05',
    start_time: '09:00:00',
    end_time: '09:30:00',
    recurrence_kind: 'schedule',
    recurrence_rule: 'FREQ=DAILY',
    ...changes,
  })

const listed = (oneTime: Block[], repeating: Block[] = []) =>
  backlogOf(oneTime, repeating, today, 30).map((item) => `${item.block.id} ${item.day}`)

describe('the Backlog', () => {
  it('has one-time blocks from before today that were never marked', () => {
    expect(
      listed([
        block('open'),
        block('done', { status: 'completed' }),
        block('skipped', { status: 'skipped' }),
        block('today', { start_date: today }),
      ]),
    ).toEqual(['open 2026-12-07'])
  })

  it('leaves out habits and blocks that complete by themselves', () => {
    expect(
      listed([
        block('habit', { habit_direction: 'positive' }),
        block('event', { auto_completes: true }),
      ]),
    ).toEqual([])
  })

  it('waits for a block lasting into today to be over', () => {
    expect(listed([block('trip', { end_date: today })])).toEqual([])
    expect(
      listed([block('late', { start_time: '23:00:00', end_time: '01:00:00', end_date: today })]),
    ).toEqual([])
  })

  it('has each day a repeating block was left open, the latest first', () => {
    const chore = daily('chore', {
      occurrences: [{ occurs_on: '2026-12-06', occurs_at: '00:00:00', status: 'completed' }],
    })

    expect(listed([], [chore])).toEqual([
      'chore 2026-12-08',
      'chore 2026-12-07',
      'chore 2026-12-05',
    ])
  })

  it('looks back 30 days for repeating blocks', () => {
    const items = listed([], [daily('chore', { start_date: '2026-01-01' })])

    expect(items).toHaveLength(30)
    expect(items.at(-1)).toBe('chore 2026-11-09')
  })

  it('puts the latest first, with one-time and repeating blocks together', () => {
    expect(
      listed(
        [block('old', { start_date: '2026-11-01' }), block('recent', { start_date: '2026-12-08' })],
        [daily('chore', { start_date: '2026-12-07', repeat_until: '2026-12-07' })],
      ),
    ).toEqual(['recent 2026-12-08', 'chore 2026-12-07', 'old 2026-11-01'])
  })
})
