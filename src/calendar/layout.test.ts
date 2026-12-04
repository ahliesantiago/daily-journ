import { describe, expect, it } from 'vitest'
import { layoutDay, type LayoutItem } from './layout'

const item = (key: string, start: number, end: number, rank = 1): LayoutItem => ({
  key,
  startMinutes: start,
  endMinutes: end,
  rank,
})

const where = (items: LayoutItem[]) =>
  Object.fromEntries(
    layoutDay(items).map((placed) => [placed.key, `${placed.column}/${placed.columns}`]),
  )

describe('layoutDay', () => {
  it('gives blocks that do not overlap the whole width', () => {
    expect(where([item('a', 0, 60), item('b', 60, 120), item('c', 300, 360)])).toEqual({
      a: '0/1',
      b: '0/1',
      c: '0/1',
    })
  })

  it('puts overlapping blocks side by side, most important on the left', () => {
    expect(
      where([item('low', 60, 120, 3), item('high', 90, 150, 1), item('mid', 60, 100, 2)]),
    ).toEqual({
      high: '0/3',
      mid: '1/3',
      low: '2/3',
    })
  })

  it('keeps separate groups apart', () => {
    expect(
      where([item('a', 0, 60), item('b', 30, 90), item('c', 600, 660), item('d', 610, 640)]),
    ).toEqual({ a: '0/2', b: '1/2', c: '0/2', d: '1/2' })
  })

  it('reuses a column once its block has ended', () => {
    // a and b overlap, c overlaps only b, so c can sit under a
    expect(where([item('a', 0, 60, 1), item('b', 30, 180, 2), item('c', 90, 120, 3)])).toEqual({
      a: '0/2',
      b: '1/2',
      c: '0/2',
    })
  })

  it('treats a very short block as taking a quarter of an hour', () => {
    expect(where([item('a', 60, 60), item('b', 70, 120)])).toEqual({ a: '0/2', b: '1/2' })
  })

  it('breaks ties by start time', () => {
    expect(where([item('later', 90, 150), item('earlier', 60, 120)])).toEqual({
      earlier: '0/2',
      later: '1/2',
    })
  })

  it('puts a block in the column the user chose, ahead of its rank', () => {
    const low = { ...item('low', 0, 60, 3), pane: 0 }

    expect(where([item('high', 0, 60, 1), low])).toEqual({ low: '0/2', high: '1/2' })
  })

  it('keeps a chosen column on the right', () => {
    const high = { ...item('high', 0, 60, 1), pane: 1 }

    expect(where([high, item('low', 0, 60, 3)])).toEqual({ low: '0/2', high: '1/2' })
  })

  it('leaves no empty column when the chosen one is further than needed', () => {
    const alone = { ...item('a', 0, 60), pane: 3 }

    expect(where([alone])).toEqual({ a: '0/1' })
  })

  it('handles no blocks', () => {
    expect(layoutDay([])).toEqual([])
  })
})
