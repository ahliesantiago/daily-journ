import { describe, expect, it } from 'vitest'
import { ancestorsOf, attachable, canAddChild, childrenOf, descendantsOf } from './family'

const block = (id: string, parent_id: string | null = null) => ({ id, parent_id })

// a > b > c, and d > e, and f alone
const all = [block('a'), block('b', 'a'), block('c', 'b'), block('d'), block('e', 'd'), block('f')]
const ids = (blocks: { id: string }[]) => blocks.map((item) => item.id)

describe('family', () => {
  it('finds children, parents and everything inside', () => {
    expect(ids(childrenOf(all, 'a'))).toEqual(['b'])
    expect(ids(ancestorsOf(all, 'c'))).toEqual(['b', 'a'])
    expect(ids(descendantsOf(all, 'a'))).toEqual(['b', 'c'])
    expect(ids(descendantsOf(all, 'f'))).toEqual([])
  })

  it('allows sub-blocks down to the third level only', () => {
    expect(canAddChild(all, 'a')).toBe(true)
    expect(canAddChild(all, 'b')).toBe(true)
    expect(canAddChild(all, 'c')).toBe(false)
  })

  it('offers only blocks without a parent that fit and make no loop', () => {
    // d has a sub-block, so it fits inside a but not inside b
    expect(ids(attachable(all, 'a'))).toEqual(['d', 'f'])
    expect(ids(attachable(all, 'b'))).toEqual(['f'])
    expect(ids(attachable(all, 'e'))).toEqual(['f'])
    expect(ids(attachable(all, 'f'))).toEqual(['d'])
  })

  it('does not loop forever on a broken family', () => {
    const loop = [block('x', 'y'), block('y', 'x')]

    expect(ancestorsOf(loop, 'x').length).toBeLessThanOrEqual(3)
    expect(descendantsOf(loop, 'x').length).toBeLessThanOrEqual(3)
  })
})
