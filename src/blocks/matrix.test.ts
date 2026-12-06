import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import type { Priority } from '@/data/templates'
import { importantPriorities, inMatrix, quadrantOf } from './matrix'

const priorities = [
  { id: 'low', position: 3, is_none: false },
  { id: 'high', position: 1, is_none: false },
  { id: 'med', position: 2, is_none: false },
  { id: 'none', position: 4, is_none: true },
] as Priority[]

const block = (changes: object) =>
  ({
    priority_id: null,
    start_date: null,
    end_date: null,
    recurrence_kind: 'none',
    status: null,
    ...changes,
  }) as Block

const rules = { important: null, urgentDays: 2 }
const today = '2026-12-07'

describe('the matrix', () => {
  it('counts the first two priorities as important until others are chosen', () => {
    expect([...importantPriorities(priorities, null)].sort()).toEqual(['high', 'med'])
    expect([...importantPriorities(priorities, ['low'])]).toEqual(['low'])
  })

  it('puts important and urgent blocks first, and the rest by what they are', () => {
    const at = (changes: object, rule = rules) =>
      quadrantOf(block(changes), today, rule, priorities)

    expect(at({ priority_id: 'high', start_date: '2026-12-08' })).toBe('first')
    expect(at({ priority_id: 'med', start_date: '2026-12-20' })).toBe('plan')
    expect(at({ priority_id: 'low', start_date: '2026-12-09' })).toBe('quick')
    expect(at({ priority_id: 'low', start_date: '2026-12-10' })).toBe('later')
    expect(at({ priority_id: 'none' })).toBe('later')
  })

  it('counts overdue as urgent, and never counts a block with no date as urgent', () => {
    expect(
      quadrantOf(
        block({ priority_id: 'high', start_date: '2026-11-01' }),
        today,
        rules,
        priorities,
      ),
    ).toBe('first')
    expect(quadrantOf(block({ priority_id: 'high' }), today, rules, priorities)).toBe('plan')
  })

  it('goes by the end of a block that lasts days, and by the rules chosen', () => {
    const lasting = block({ priority_id: 'high', start_date: '2026-12-01', end_date: '2026-12-30' })

    expect(quadrantOf(lasting, today, rules, priorities)).toBe('plan')
    expect(quadrantOf(lasting, today, { important: null, urgentDays: 30 }, priorities)).toBe(
      'first',
    )
  })

  it('leaves out repeating, finished and cancelled blocks', () => {
    expect(inMatrix(block({}))).toBe(true)
    expect(inMatrix(block({ recurrence_kind: 'schedule' }))).toBe(false)
    expect(inMatrix(block({ status: 'completed' }))).toBe(false)
    expect(inMatrix(block({ status: 'cancelled' }))).toBe(false)
  })
})
