import { describe, expect, it } from 'vitest'
import type { Block } from '@/data/blocks'
import { carryOn, withMove } from './boardMove'
import type { Group } from './grouping'

const card = (id: string) => ({ id, title: id }) as Block
const groups: Group[] = [
  { key: 'high', label: 'High', items: [card('a'), card('b')] },
  { key: 'low', label: 'Low', items: [card('c')] },
  { key: 'none', label: 'None', items: [] },
]

describe('a card moved to another column', () => {
  it('shows in its new column, and not the old one', () => {
    const shown = withMove(groups, { block: card('a'), from: 'high', to: 'none' })
    expect(shown.map((group) => group.items.map((item) => item.id))).toEqual([['b'], ['c'], ['a']])
  })

  it('changes nothing without a move, or one that goes nowhere', () => {
    expect(withMove(groups, null)).toBe(groups)
    expect(withMove(groups, { block: card('a'), from: 'high', to: 'high' })).toBe(groups)
  })

  it('carries on from the first column when moved again', () => {
    const first = { block: card('a'), from: 'high', to: 'low' }
    expect(carryOn(first, { block: card('a'), from: 'low', to: 'none' })).toEqual({
      block: card('a'),
      from: 'high',
      to: 'none',
    })
  })

  it('is nothing once it is back where it started', () => {
    const first = { block: card('a'), from: 'high', to: 'low' }
    expect(carryOn(first, { block: card('a'), from: 'low', to: 'high' })).toBeNull()
  })

  it('starts over for another card', () => {
    const first = { block: card('a'), from: 'high', to: 'low' }
    expect(carryOn(first, { block: card('b'), from: 'high', to: 'none' })).toEqual({
      block: card('b'),
      from: 'high',
      to: 'none',
    })
  })
})
