import { describe, expect, it } from 'vitest'
import { swipeBlockedAt, swipeOf, type Gesture } from './swipe'

const gesture = (changes: Partial<Gesture>): Gesture => ({
  dx: -120,
  dy: 5,
  duration: 200,
  waited: 10,
  ...changes,
})

describe('swipeOf', () => {
  it('goes to the next day on a swipe left and the previous day on a swipe right', () => {
    expect(swipeOf(gesture({ dx: -120 }), false)).toBe(1)
    expect(swipeOf(gesture({ dx: 120 }), false)).toBe(-1)
  })

  it('ignores short swipes', () => {
    expect(swipeOf(gesture({ dx: -30 }), false)).toBe(0)
  })

  it('ignores mostly vertical movement, which is scrolling', () => {
    expect(swipeOf(gesture({ dx: -80, dy: 100 }), false)).toBe(0)
  })

  it('ignores slow movements', () => {
    expect(swipeOf(gesture({ duration: 1500 }), false)).toBe(0)
  })

  it('leaves a held block alone, since that is dragging it', () => {
    expect(swipeOf(gesture({ waited: 400 }), true)).toBe(0)
    expect(swipeOf(gesture({ waited: 400 }), false)).toBe(1)
    expect(swipeOf(gesture({ waited: 30 }), true)).toBe(1)
  })
})

describe('swipeBlockedAt', () => {
  it('blocks fields, dialogs and resize handles', () => {
    document.body.innerHTML = `<input id="a"><div role="dialog"><p id="b"></p></div>
      <button aria-label="Resize “x”" id="c"></button><p id="d"></p>`
    const get = (id: string) => document.getElementById(id)
    expect(swipeBlockedAt(get('a'))).toBe(true)
    expect(swipeBlockedAt(get('b'))).toBe(true)
    expect(swipeBlockedAt(get('c'))).toBe(true)
    expect(swipeBlockedAt(get('d'))).toBe(false)
  })
})
