import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { chosenOf, matches, narrowingOf } from './narrowing'
import type { TemplateLists } from './useTemplateLists'

const lists = {
  priorities: [
    { id: 'high', name: 'High', is_none: false, position: 1 },
    { id: 'none', name: 'None', is_none: true, position: 2 },
  ],
} as unknown as TemplateLists

const block = {
  category_ids: ['work', 'home'],
  tag_ids: ['urgent'],
  type_id: 'tasks',
  priority_id: null,
} as unknown as Block

describe('narrowing', () => {
  it('reads the known filters from the address', () => {
    expect(chosenOf(new URLSearchParams('category=work&tag=&view=list&type=tasks'))).toEqual({
      category: 'work',
      type: 'tasks',
    })
  })

  it('counts a block without a priority as the None priority', () => {
    const none = narrowingOf({ priority: 'none' }, lists)
    expect(none.priority).toEqual({ id: 'none', none: true })
    expect(matches(block, none)).toBe(true)
    expect(matches(block, narrowingOf({ priority: 'high' }, lists))).toBe(false)
  })

  it('needs every chosen filter to match', () => {
    expect(matches(block, narrowingOf({ category: 'home', tag: 'urgent' }, lists))).toBe(true)
    expect(matches(block, narrowingOf({ category: 'home', type: 'events' }, lists))).toBe(false)
    expect(matches(block, narrowingOf({ tag: 'later' }, lists))).toBe(false)
    expect(matches(block, narrowingOf({}, lists))).toBe(true)
  })
})
