import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Block } from '@/data/blocks'
import { groupBlocks, inOrder, missingOf } from './grouping'
import { sortBlocks } from './sorting'
import type { TemplateLists } from './useTemplateLists'

const mocks = vi.hoisted(() => ({
  patch: vi.fn(),
  setCategories: vi.fn(),
  versions: vi.fn(),
}))
vi.mock('@/data/blocks', () => ({ blocks: mocks }))

const lists = {
  types: [
    { id: 'tasks', name: 'Tasks', is_default: true },
    { id: 'habits', name: 'Habits', is_default: true },
    { id: 'mine', name: 'Chores', is_default: false },
  ],
  priorities: [
    { id: 'low', name: 'Low', position: 2, is_none: false },
    { id: 'high', name: 'High', position: 1, is_none: false },
    { id: 'none', name: 'None', position: 3, is_none: true },
  ],
  categories: [
    { id: 'work', name: 'Work', color: 'blue' },
    { id: 'home', name: 'Home', color: 'green' },
  ],
  tags: [],
  frequencies: [],
} as unknown as TemplateLists

const block = (id: string, changes: object = {}) =>
  ({
    id,
    title: id,
    type_id: 'tasks',
    priority_id: null,
    category_ids: [],
    start_date: null,
    recurrence_kind: 'none',
    ...changes,
  }) as unknown as Block

const titles = (groups: { items: Block[] }[]) => groups.map((group) => group.items.map((b) => b.id))

describe('grouping', () => {
  const items = [
    block('a', { priority_id: 'high', category_ids: ['work', 'home'] }),
    block('b', { priority_id: 'low', type_id: 'mine' }),
    block('c'),
  ]

  it('puts priorities in their own order, with blocks that have none under None', () => {
    const groups = groupBlocks(items, 'priority', lists, {}, false)

    expect(groups.map((group) => group.label)).toEqual(['High', 'Low', 'None'])
    expect(titles(groups)).toEqual([['a'], ['b'], ['c']])
  })

  it('puts a block in each of its categories, and the rest under No category', () => {
    const groups = groupBlocks(items, 'category', lists, {}, false)

    expect(groups.map((group) => group.label)).toEqual(['Work', 'Home', 'No category'])
    expect(titles(groups)).toEqual([['a'], ['a'], ['b', 'c']])
  })

  it('follows the order the user chose, with new ones after', () => {
    const groups = groupBlocks(items, 'type', lists, { type: ['mine', 'tasks'] }, false)

    expect(groups.map((group) => group.label)).toEqual(['Chores', 'Tasks'])
    expect(inOrder([{ id: 'x' }, { id: 'y' }, { id: 'z' }], ['z'])).toEqual([
      { id: 'z' },
      { id: 'x' },
      { id: 'y' },
    ])
  })

  it('keeps empty groups for a board, and leaves them out otherwise', () => {
    expect(groupBlocks(items, 'type', lists, {}, true).map((group) => group.label)).toEqual([
      'Tasks',
      'Habits',
      'Chores',
    ])
    expect(groupBlocks([], 'none', lists, {}, false)).toEqual([])
  })

  it('says what a block is missing', () => {
    expect(missingOf(block('c'), lists)).toEqual(['category', 'priority', 'schedule'])
    expect(
      missingOf(
        block('d', { priority_id: 'high', category_ids: ['work'], start_date: '2026-12-07' }),
        lists,
      ),
    ).toEqual([])
    // A priority of None is no priority, and a repeating block has its rhythm
    expect(
      missingOf(
        block('e', { priority_id: 'none', category_ids: ['work'], recurrence_kind: 'general' }),
        lists,
      ),
    ).toEqual(['priority'])
  })
})

describe('moving a block to another group', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.patch.mockResolvedValue(undefined)
    mocks.setCategories.mockResolvedValue(undefined)
  })

  async function move(...args: Parameters<typeof import('./moveBlock').moveBlock>) {
    const { moveBlock } = await import('./moveBlock')
    return moveBlock(...args)
  }

  it('changes the priority', async () => {
    await move(block('a'), 'priority', 'none', 'high', lists)

    expect(mocks.patch).toHaveBeenCalledWith('a', { priority_id: 'high' })
  })

  it('swaps one category for another, keeping the others', async () => {
    await move(block('a', { category_ids: ['work', 'x'] }), 'category', 'work', 'home', lists)

    expect(mocks.setCategories).toHaveBeenCalledWith('a', ['x', 'home'])
  })

  it('takes a category away when moved to No category, and adds one from it', async () => {
    await move(block('a', { category_ids: ['work'] }), 'category', 'work', '__none', lists)
    expect(mocks.setCategories).toHaveBeenLastCalledWith('a', [])

    await move(block('b'), 'category', '__none', 'home', lists)
    expect(mocks.setCategories).toHaveBeenLastCalledWith('b', ['home'])
  })

  it('changes the type, but not between habits and other blocks', async () => {
    await move(block('a'), 'type', 'tasks', 'mine', lists)
    expect(mocks.patch).toHaveBeenCalledWith('a', { type_id: 'mine' })

    await expect(move(block('b'), 'type', 'tasks', 'habits', lists)).rejects.toThrow(/habits/)
    await expect(
      move(block('c', { type_id: 'habits' }), 'type', 'habits', 'tasks', lists),
    ).rejects.toThrow()
  })

  it('moves every part of a habit that was changed from a date onward', async () => {
    mocks.versions.mockResolvedValue([block('v1'), block('v2')])

    await move(block('v2', { habit_id: 'v1' }), 'priority', 'none', 'high', lists)

    expect(mocks.patch.mock.calls.map((call) => call[0])).toEqual(['v1', 'v2'])
  })

  it('does nothing when dropped where it was', async () => {
    await move(block('a'), 'priority', 'high', 'high', lists)

    expect(mocks.patch).not.toHaveBeenCalled()
  })
})

describe('grouping by frequency', () => {
  const withFrequencies = {
    ...lists,
    frequencies: [
      { id: 'rarely', name: 'Occasionally' },
      { id: 'often', name: 'Frequently' },
    ],
  } as unknown as TemplateLists
  const schedule = (id: string, rule: string) =>
    block(id, { recurrence_kind: 'schedule', recurrence_rule: rule })

  it('groups repeating blocks by their rhythm, sorted most often first, and leaves out the rest', () => {
    const items = [
      block('once'),
      schedule('biweekly', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO'),
      schedule('twice weekly', 'FREQ=WEEKLY;BYDAY=TU,SA'),
      block('3 a week', { recurrence_kind: 'per_period', times_per_period: 3, period: 'week' }),
      schedule('quarterly', 'FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=5'),
      schedule('daily', 'FREQ=DAILY'),
      block('sometimes', { recurrence_kind: 'general', frequency_id: 'rarely' }),
      block('a lot', { recurrence_kind: 'general', frequency_id: 'often' }),
    ]
    const sorted = sortBlocks(items, 'often', withFrequencies)
    const groups = groupBlocks(sorted, 'frequency', withFrequencies, {}, false)

    expect(groups.map((group) => group.label)).toEqual([
      'Daily',
      'Weekly',
      'Monthly',
      'Custom frequencies',
    ])
    expect(titles(groups)).toEqual([
      ['daily'],
      ['3 a week', 'twice weekly', 'biweekly'],
      ['quarterly'],
      ['a lot', 'sometimes'],
    ])
  })
})
