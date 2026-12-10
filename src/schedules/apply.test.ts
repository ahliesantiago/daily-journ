import { describe, expect, it } from 'vitest'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { placementsOnDay } from '@/calendar/occurrences'
import type { Block } from '@/data/blocks'
import type { Entry, FocusGroup, ScheduleTemplate } from '@/data/schedules'
import { blockFrom, inOrder, preview, templateStart } from './apply'
import { byGroup } from './groups'

const day = '2026-12-07'

const entry = (id: string, changes: Partial<Entry> = {}) =>
  ({
    id,
    block_id: null,
    title: id,
    type_id: 'tasks',
    priority_id: null,
    description: '',
    tag_ids: [],
    category_ids: [],
    start_time: null,
    duration_minutes: null,
    created_at: id,
    ...changes,
  }) as Entry

const block = (id: string, changes: object = {}) =>
  ({
    id,
    title: id,
    start_date: null,
    end_date: null,
    start_time: null,
    end_time: null,
    status: null,
    pane_position: null,
    recurrence_kind: 'none',
    recurrence_rule: null,
    repeat_until: null,
    ...changes,
  }) as unknown as Block

const read = entry('read', { start_time: '07:30:00', duration_minutes: 20 })
const stretch = entry('stretch', { start_time: '07:00:00' })
const tidy = entry('tidy')

const rows = (changes: Partial<Parameters<typeof preview>[0]> = {}) =>
  preview({
    entries: [tidy, read, stretch],
    day,
    startAt: null,
    linked: [],
    onDay: [],
    defaultDuration: 30,
    ...changes,
  })

describe('a schedule', () => {
  it('lists timed entries by time, then the rest', () => {
    expect(inOrder([tidy, read, stretch]).map((item) => item.id)).toEqual([
      'stretch',
      'read',
      'tidy',
    ])
    expect(templateStart([tidy, read, stretch])).toBe('07:00')
    expect(templateStart([tidy])).toBeNull()
  })

  it('lands at its own times, with default lengths where none is set', () => {
    expect(rows().map((row) => [row.title, row.time, row.length])).toEqual([
      ['stretch', '07:00', 30],
      ['read', '07:30', 20],
      ['tidy', null, 30],
    ])
  })

  it('shifts together to another start', () => {
    expect(rows({ startAt: '09:15' }).map((row) => row.time)).toEqual(['09:15', '09:45', null])
  })

  it('carries entries pushed past midnight into the next day', () => {
    const shifted = rows({ startAt: '23:45' })

    expect(shifted.map((row) => [row.date, row.time])).toEqual([
      [day, '23:45'],
      ['2026-12-08', '00:15'],
      [day, null],
    ])
  })

  it('says what each entry would overlap, leaving cancelled blocks out', () => {
    const dentist = block('Dentist', {
      start_date: day,
      start_time: '07:45:00',
      end_time: '09:00:00',
    })
    const called = block('Called off', {
      start_date: day,
      start_time: '07:00:00',
      end_time: '08:00:00',
      status: 'cancelled',
    })
    const onDay = [dentist, called].flatMap((item) => placementsOnDay(item, day, 30))

    expect(rows({ onDay }).map((row) => row.overlaps)).toEqual([[], ['Dentist'], []])
  })

  it('uses the block of an entry that adds to one: its title, length and place', () => {
    const gym = block('Gym', {
      start_date: day,
      start_time: '18:00:00',
      end_time: '19:30:00',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
    })
    const linked = entry('g', {
      block_id: 'Gym',
      title: null,
      type_id: null,
      start_time: '08:00:00',
    })

    expect(rows({ entries: [linked], linked: [gym] })).toMatchObject([
      { title: 'Gym', length: 90, already: true },
    ])
    expect(rows({ entries: [linked], linked: [gym], day: '2026-12-08' })).toMatchObject([
      { already: false },
    ])
    // A block that can't be found adds nothing
    expect(rows({ entries: [linked] })).toEqual([])
  })

  it('creates a block from a new entry, leaving out tags that are gone', () => {
    const habit = entry('Run', {
      type_id: 'habits',
      start_time: '23:30:00',
      duration_minutes: 60,
      tag_ids: ['here', 'gone'],
    })
    const lists = {
      types: [{ id: 'habits', name: 'Habits', is_default: true }],
      tags: [{ id: 'here' }],
      categories: [],
    } as unknown as TemplateLists

    expect(blockFrom(rows({ entries: [habit] })[0]!, lists)).toMatchObject({
      title: 'Run',
      habitDirection: 'positive',
      // A habit is one to use again
      recurrence: { kind: 'general', frequencyId: null },
      startDate: day,
      startTime: '23:30',
      endDate: '2026-12-08',
      endTime: '00:30',
      tagIds: ['here'],
    })
  })

  it('puts a block in the default category when its entry has none left', () => {
    const lists = {
      types: [{ id: 'tasks', name: 'Tasks', is_default: true }],
      tags: [],
      categories: [{ id: 'default' }, { id: 'work' }],
    } as unknown as TemplateLists
    const [kept, emptied] = rows({
      entries: [entry('a', { category_ids: ['work'] }), entry('b', { category_ids: ['gone'] })],
    })

    expect(blockFrom(kept!, lists, 'default').categoryIds).toEqual(['work'])
    expect(blockFrom(emptied!, lists, 'default').categoryIds).toEqual(['default'])
  })

  it('gives a new block its entry’s icon, and shows an added block’s own', () => {
    const lists = {
      types: [{ id: 'tasks', name: 'Tasks', is_default: true }],
      tags: [],
      categories: [],
    } as unknown as TemplateLists
    const gym = block('gym', { recurrence_kind: 'general', icon: 'dumbbell' })
    const [own, added] = rows({
      entries: [
        entry('Journal', { icon: 'notebook-pen', start_time: '07:00:00' }),
        entry('Gym', { title: null, block_id: 'gym', start_time: '08:00:00' }),
      ],
      linked: [gym],
    })

    expect(blockFrom(own!, lists).icon).toBe('notebook-pen')
    expect(added).toMatchObject({ title: 'gym', icon: 'dumbbell' })
  })

  it('is grouped by focus, with the ungrouped last and empty groups left out', () => {
    const groups = [
      { id: 'rest', name: 'Rest' },
      { id: 'work', name: 'Work' },
    ] as FocusGroup[]
    const templates = [
      { id: 'a', group_id: null },
      { id: 'b', group_id: 'work' },
    ] as ScheduleTemplate[]

    expect(byGroup(templates, groups).map((group) => group.name)).toEqual(['Work', 'No group'])
  })
})
