import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Block } from '@/data/blocks'
import { blocksData } from '../test/mockData'
import { saveDrag, savePostpone } from './moveFamily'
import { placementsOnDay } from './occurrences'

vi.mock('@/data/blocks', async () => ({ blocks: (await import('../test/mockData')).blocksData }))

const day = '2026-12-07'
const daily = { recurrence_kind: 'schedule', recurrence_rule: 'FREQ=DAILY' }

const block = (id: string, start: string, end: string, changes: object = {}) =>
  ({
    id,
    title: id,
    parent_id: null,
    start_date: '2026-12-01',
    end_date: '2026-12-01',
    start_time: `${start}:00`,
    end_time: `${end}:00`,
    pane_position: null,
    status: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    ...changes,
  }) as unknown as Block

describe('saving a family', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    blocksData.splitSeries.mockImplementation(async (id: string) => `${id}-later`)
  })

  it('splits repeating sub-blocks along with their parent, and moves the new parts', async () => {
    const parent = block('p', '07:00', '09:00', daily)
    const habit = block('h', '07:00', '07:30', { ...daily, parent_id: 'p' })
    const later = block('n', '07:30', '08:00', {
      parent_id: 'p',
      start_date: '2026-12-09',
      end_date: '2026-12-09',
    })
    const past = block('o', '07:30', '08:00', { parent_id: 'p' })
    const placement = placementsOnDay(parent, day, 30)[0]!

    await saveDrag({
      placement,
      change: { start: 480, moved: 60 },
      scope: 'future',
      followers: placementsOnDay(habit, day, 30),
      subBlocks: [habit, later, past],
    })

    expect(blocksData.splitSeries.mock.calls).toEqual([
      ['p', day],
      ['h', day],
    ])
    // What belongs to the later days goes to the later part of the parent
    expect(blocksData.patch.mock.calls).toEqual([
      ['h-later', { parent_id: 'p-later' }],
      ['n', { parent_id: 'p-later' }],
    ])
    expect(blocksData.changeSeries.mock.calls.map((call) => [call[0], call[2].time.start])).toEqual(
      [
        ['p-later', '08:00'],
        ['h-later', '08:00'],
      ],
    )
  })

  it('moves just the day of a repeating sub-block under a one-time parent', async () => {
    const parent = block('p', '07:00', '09:00', { start_date: day, end_date: day })
    const habit = block('h', '07:00', '07:30', { ...daily, parent_id: 'p' })

    await saveDrag({
      placement: placementsOnDay(parent, day, 30)[0]!,
      change: { start: 480, moved: 60 },
      scope: 'all',
      followers: placementsOnDay(habit, day, 30),
      subBlocks: [habit],
    })

    expect(blocksData.changeSeries).not.toHaveBeenCalled()
    expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
      'h',
      { on: day, at: '00:00' },
      { start_time: '08:00', duration_minutes: 30 },
    )
  })

  it('shifts a series to another day, then sets its new time', async () => {
    blocksData.shiftSeries.mockResolvedValue('p-later')
    const parent = block('p', '07:00', '09:00', {
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
    })

    await saveDrag({
      placement: placementsOnDay(parent, day, 30)[0]!,
      change: { start: 480, moved: 60, days: 1 },
      scope: 'all',
      followers: [],
      subBlocks: [],
    })

    expect(blocksData.shiftSeries).toHaveBeenCalledWith('p', null, {
      rule: 'FREQ=WEEKLY;BYDAY=TU',
      startShift: 0,
      dayShift: 1,
      weekday: 1,
    })
    expect(blocksData.changeSeries).toHaveBeenCalledWith(
      'p-later',
      null,
      expect.objectContaining({ time: { start: '08:00', end: '10:00', endDays: 0 } }),
    )
  })

  it('moves nothing along when only the column changes', async () => {
    const parent = block('p', '07:00', '09:00', { start_date: day, end_date: day })
    const child = block('c', '07:00', '07:30', { parent_id: 'p', start_date: day, end_date: day })

    await saveDrag({
      placement: placementsOnDay(parent, day, 30)[0]!,
      change: { pane: 1 },
      scope: 'all',
      followers: placementsOnDay(child, day, 30),
      subBlocks: [child],
    })

    expect(blocksData.patch.mock.calls).toEqual([['p', { pane_position: 1 }]])
  })

  it('postpones the sub-blocks within the hours along with their parent', async () => {
    const parent = block('p', '07:00', '09:00', { start_date: day, end_date: day })
    const child = block('c', '07:00', '07:30', { parent_id: 'p', start_date: day, end_date: day })
    blocksData.listSubBlocks.mockResolvedValue([child])

    await savePostpone(parent, 30)

    const gone = { start_date: null, end_date: null }
    expect(blocksData.patch.mock.calls).toEqual([
      ['p', gone],
      ['c', gone],
    ])
  })
})
