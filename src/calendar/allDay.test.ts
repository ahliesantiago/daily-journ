import { describe, expect, it } from 'vitest'
import { packBars } from './allDay'
import type { Placement } from './occurrences'

const item = (key: string, title = key) =>
  ({ key, block: { title }, kind: 'unfixed' }) as unknown as Placement

const days = ['d0', 'd1', 'd2', 'd3']

function pack(byDay: Record<string, Placement[]>) {
  return packBars(days, (day) => byDay[day] ?? []).map(({ placement, ...rest }) => ({
    key: placement.key,
    ...rest,
  }))
}

describe('packBars', () => {
  it('joins the days of a block that lasts several into one bar', () => {
    const trip = item('trip')

    expect(pack({ d1: [trip], d2: [trip] })).toEqual([{ key: 'trip', first: 1, last: 2, row: 0 }])
  })

  it('puts bars that share a day on separate lines', () => {
    const a = item('a')
    const b = item('b')

    expect(pack({ d0: [a, b], d1: [a] })).toEqual([
      { key: 'a', first: 0, last: 1, row: 0 },
      { key: 'b', first: 0, last: 0, row: 1 },
    ])
  })

  it('reuses a line once its bar has ended', () => {
    const a = item('a')
    const b = item('b')

    expect(pack({ d0: [a], d1: [b] })).toEqual([
      { key: 'a', first: 0, last: 0, row: 0 },
      { key: 'b', first: 1, last: 1, row: 0 },
    ])
  })

  it('has no bars when nothing is all day', () => {
    expect(pack({})).toEqual([])
  })
})
