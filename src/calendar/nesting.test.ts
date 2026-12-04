import { describe, expect, it } from 'vitest'
import { arrange, type NestItem } from './nesting'

const item = (
  id: string,
  start: number,
  end: number,
  parentId: string | null = null,
  rank = 1,
): NestItem => ({ key: id, blockId: id, parentId, startMinutes: start, endMinutes: end, rank })

const none = () => false
const open = () => false
const shut = () => true

function place(
  items: NestItem[],
  related: (a: string, b: string) => boolean = none,
  closed = open,
) {
  return Object.fromEntries(
    arrange(items, related, closed).map((box) => [
      box.key,
      { left: +box.left.toFixed(3), width: +box.width.toFixed(3), depth: box.depth },
    ]),
  )
}

describe('arrange', () => {
  const routine = item('routine', 420, 540)
  const stretch = item('stretch', 420, 450, 'routine')
  const breakfast = item('breakfast', 480, 525, 'routine')

  it('draws sub-blocks over their parent, leaving its left edge free', () => {
    expect(place([routine, stretch, breakfast])).toEqual({
      routine: { left: 0, width: 1, depth: 0 },
      stretch: { left: 0.3, width: 0.7, depth: 1 },
      breakfast: { left: 0.3, width: 0.7, depth: 1 },
    })
  })

  it('goes three levels deep', () => {
    const sip = item('sip', 485, 490, 'breakfast')

    expect(place([routine, breakfast, sip]).sip).toEqual({ left: 0.51, width: 0.49, depth: 2 })
  })

  it('puts sub-blocks that overlap each other side by side inside the parent', () => {
    const boxes = place([routine, stretch, item('water', 420, 450, 'routine')])

    expect(boxes.stretch!.width).toBeCloseTo(0.35, 2)
    expect(boxes.water!.width).toBeCloseTo(0.35, 2)
    expect(boxes.stretch!.left).not.toBe(boxes.water!.left)
  })

  it('tucks sub-blocks away when the parent is collapsed, and counts them', () => {
    const boxes = arrange([routine, stretch, breakfast], none, shut)

    expect(boxes.map((box) => box.key)).toEqual(['routine'])
    expect(boxes[0]).toMatchObject({ subBlocks: 2, collapsed: true })
  })

  it('keeps a sub-block outside its parent hours as a block of its own', () => {
    const late = item('late', 530, 600, 'routine')
    const boxes = arrange([routine, late], none, shut)

    expect(boxes.map((box) => [box.key, box.depth, box.inside])).toEqual([
      ['routine', 0, false],
      ['late', 0, false],
    ])
    expect(boxes[0]!.subBlocks).toBe(0)
  })

  it('puts unrelated blocks beside a parent and its sub-blocks', () => {
    const boxes = place([routine, stretch, item('call', 430, 500)])

    expect(boxes.routine!.width).toBe(0.5)
    expect(boxes.call).toEqual({ left: 0.5, width: 0.5, depth: 0 })
    expect(boxes.stretch).toEqual({ left: 0.15, width: 0.35, depth: 1 })
  })

  it('draws a related block over the more important one, even when collapsed', () => {
    const items = [item('study', 600, 720, null, 1), item('notes', 690, 780, null, 2)]
    const linked = () => true

    expect(place(items, linked, shut)).toEqual({
      study: { left: 0, width: 1, depth: 0 },
      notes: { left: 0.3, width: 0.7, depth: 1 },
    })
  })

  it('leaves room for an overlay that runs past its host', () => {
    const items = [
      item('study', 600, 660, null, 1),
      item('notes', 630, 720, null, 2),
      item('gym', 690, 750, null, 3),
    ]
    const boxes = place(items, (a, b) => a !== 'gym' && b !== 'gym')

    // gym does not overlap study, but it does overlap what is drawn over study
    expect(boxes.study!.width).toBe(0.5)
    expect(boxes.gym).toEqual({ left: 0.5, width: 0.5, depth: 0 })
  })

  it('does not overlay related blocks that do not overlap', () => {
    const items = [item('a', 0, 60), item('b', 60, 120)]

    expect(place(items, () => true)).toEqual({
      a: { left: 0, width: 1, depth: 0 },
      b: { left: 0, width: 1, depth: 0 },
    })
  })

  it('starts a block drawn over another below the title underneath', () => {
    const sip = item('sip', 420, 425, 'stretch')
    const boxes = arrange([routine, stretch, breakfast, sip], none, open)
    const room = Object.fromEntries(boxes.map((box) => [box.key, box.headroom]))

    // Each level that starts at the same time moves down by one more title
    expect(room).toEqual({ routine: 0, stretch: 20, sip: 40, breakfast: 0 })
    expect(boxes.find((box) => box.key === 'routine')!.covered).toBe(true)
    expect(boxes.find((box) => box.key === 'breakfast')!.covered).toBe(false)
  })

  it('handles no blocks', () => {
    expect(arrange([], none, open)).toEqual([])
  })
})
