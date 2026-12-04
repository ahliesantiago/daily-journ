import { layoutDay, type LayoutItem } from './layout'

export interface NestItem extends LayoutItem {
  blockId: string
  parentId: string | null
}

export interface Boxed extends NestItem {
  /** Across the width of the hours, from 0 to 1 */
  left: number
  width: number
  /** 0 for a block on its own, more for one drawn over another */
  depth: number
  /** Its column among the blocks beside it */
  column: number
  columns: number
  /** Whether it is drawn inside its parent */
  inside: boolean
  /** Sub-blocks that fall within its hours, and whether they are tucked away */
  subBlocks: number
  collapsed: boolean
  /** Whether other blocks are drawn over it */
  covered: boolean
  /** How far below its start it begins, so the title of the block under it stays readable */
  headroom: number
}

/** The room a block's title line takes, in minutes of height */
export const titleRoom = 20

/** How much of a block stays uncovered on its left, so its name can be read and it can be clicked */
export const indent = 0.3

const overlaps = (a: LayoutItem, b: LayoutItem) =>
  a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes

const within = (inner: LayoutItem, outer: LayoutItem) =>
  outer.startMinutes <= inner.startMinutes && inner.endMinutes <= outer.endMinutes

/**
 * Places the blocks of a day. A sub-block within its parent's hours is drawn over the parent,
 * as is a related block that overlaps a more important one. Others sit side by side
 */
export function arrange(
  items: NestItem[],
  related: (a: string, b: string) => boolean,
  isCollapsed: (blockId: string) => boolean,
): Boxed[] {
  const order = [...items].sort(
    (a, b) => a.rank - b.rank || a.startMinutes - b.startMinutes || a.key.localeCompare(b.key),
  )
  /** What each block is drawn over */
  const over = new Map<string, { host: NestItem; inside: boolean }>()
  for (const item of order) {
    const parent = order.find((other) => other.blockId === item.parentId && within(item, other))
    if (parent) over.set(item.key, { host: parent, inside: true })
  }
  order.forEach((item, index) => {
    if (over.has(item.key)) return
    const host = order
      .slice(0, index)
      .find(
        (other) =>
          !over.has(other.key) && related(item.blockId, other.blockId) && overlaps(item, other),
      )
    if (host) over.set(item.key, { host, inside: false })
  })

  const heldBy = (host: NestItem) => order.filter((item) => over.get(item.key)?.host === host)

  /** The hours a block takes up together with everything drawn over it */
  function reach(item: NestItem): LayoutItem {
    const parts = [item, ...heldBy(item).map(reach)]
    return {
      key: item.key,
      rank: item.rank,
      pane: item.pane,
      startMinutes: Math.min(...parts.map((part) => part.startMinutes)),
      endMinutes: Math.max(...parts.map((part) => part.endMinutes)),
    }
  }

  /** `clear` is the first minute that doesn't hide the title of the block underneath */
  function draw(
    group: NestItem[],
    left: number,
    width: number,
    depth: number,
    clear: number,
  ): Boxed[] {
    return layoutDay(group.map(reach)).flatMap(({ key, column, columns }) => {
      const item = group.find((other) => other.key === key)!
      const held = heldBy(item)
      const subBlocks = held.filter((other) => over.get(other.key)!.inside).length
      const collapsed = subBlocks > 0 && isCollapsed(item.blockId)
      const shown = held.filter((other) => !(collapsed && over.get(other.key)!.inside))
      const box: Boxed = {
        ...item,
        left: left + (column / columns) * width,
        width: width / columns,
        depth,
        column,
        columns,
        inside: over.get(item.key)?.inside ?? false,
        subBlocks,
        collapsed,
        covered: shown.length > 0,
        headroom: Math.max(0, clear - item.startMinutes),
      }
      return [
        box,
        ...draw(
          shown,
          box.left + box.width * indent,
          box.width * (1 - indent),
          depth + 1,
          item.startMinutes + box.headroom + titleRoom,
        ),
      ]
    })
  }

  return draw(
    order.filter((item) => !over.has(item.key)),
    0,
    1,
    0,
    0,
  )
}
