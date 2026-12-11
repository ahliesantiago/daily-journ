import { beforeEach, describe, expect, it, vi } from 'vitest'
import { inputOf } from '@/blocks/input'
import type { Block } from '@/data/blocks'
import { blocksData } from '../test/mockData'
import { dayChanges, saveRepeat } from './editDay'
import { placementsOnDay } from './occurrences'

vi.mock('@/data/blocks', async () => ({ blocks: (await import('../test/mockData')).blocksData }))

const chore = {
  id: 'c',
  title: 'Tidy desk',
  type_id: 'tasks',
  description: '',
  priority_id: null,
  habit_direction: null,
  parent_id: null,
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
  ask_rating: false,
  rating_scale_id: null,
  tag_ids: [],
  category_ids: [],
  goal_ids: ['g1'],
  occurrences: [],
} as unknown as Block

describe('links to Goals & Projects', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.saveOccurrence.mockResolvedValue(undefined)
    blocksData.setGoals.mockResolvedValue(undefined)
  })

  const [placement] = placementsOnDay(chore, '2026-12-07', 30)
  const before = inputOf(chore)
  const after = { ...before, goalIds: ['g1', 'g2'] }

  it('are never kept for one day alone', () => {
    expect(dayChanges(placement!, { before, after })).toEqual({ overrides: null })
  })

  it('change for the whole series when one day is saved', async () => {
    await saveRepeat(placement!, { before, after }, 'one', 30)

    expect(blocksData.setGoals).toHaveBeenCalledWith('c', ['g1', 'g2'])
  })

  it('stay as they are when they weren’t changed', async () => {
    await saveRepeat(placement!, { before, after: { ...before, title: 'Tidy' } }, 'one', 30)

    expect(blocksData.setGoals).not.toHaveBeenCalled()
  })
})

describe('icons', () => {
  const [placement] = placementsOnDay({ ...chore, icon: 'house' } as Block, '2026-12-07', 30)
  const before = inputOf({ ...chore, icon: 'house' } as Block)

  it('can be one day’s own', () => {
    const after = { ...before, icon: 'sparkles' }

    expect(dayChanges(placement!, { before, after })).toEqual({ overrides: { icon: 'sparkles' } })
  })

  it('can be taken away for one day', () => {
    const after = { ...before, icon: null }

    expect(dayChanges(placement!, { before, after })).toEqual({ overrides: { icon: null } })
  })
})

describe('reminders', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.saveOccurrence.mockResolvedValue(undefined)
    blocksData.patch.mockResolvedValue(undefined)
  })

  const timed = { ...chore, start_time: '09:00:00', reminder_off: false, remind_before: null }
  const [placement] = placementsOnDay(timed as Block, '2026-12-07', 30)
  const before = inputOf(timed as Block)
  const after = { ...before, reminder: { ...before.reminder, before: 60 } }

  it('are never kept for one day alone', () => {
    expect(dayChanges(placement!, { before, after })).toEqual({ overrides: null })
  })

  it('change for the whole series when one day is saved', async () => {
    await saveRepeat(placement!, { before, after }, 'one', 30)

    expect(blocksData.patch).toHaveBeenCalledWith('c', {
      reminder_off: false,
      remind_before: 60,
      remind_at: null,
    })
  })
})
