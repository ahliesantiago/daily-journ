/** The shortest a block is drawn, in minutes, so a short one can still be clicked */
export const shortestVisible = 15

export interface LayoutItem {
  key: string
  startMinutes: number
  endMinutes: number
  /** Lower is more important. The most important block sits furthest left */
  rank: number
}

export interface Positioned extends LayoutItem {
  /** 0 is the left-most */
  column: number
  /** How many columns the blocks that overlap this one share */
  columns: number
}

const drawnEnd = (item: LayoutItem) =>
  Math.max(item.endMinutes, item.startMinutes + shortestVisible)

const overlap = (a: LayoutItem, b: LayoutItem) =>
  a.startMinutes < drawnEnd(b) && b.startMinutes < drawnEnd(a)

/**
 * Places blocks that overlap side by side. Blocks are grouped by who overlaps whom,
 * and inside a group the most important block takes the left-most column
 */
export function layoutDay(items: LayoutItem[]): Positioned[] {
  const byTime = [...items].sort((a, b) => a.startMinutes - b.startMinutes)
  const groups: LayoutItem[][] = []
  let groupEnd = -1
  for (const item of byTime) {
    if (groups.length && item.startMinutes < groupEnd) {
      groups[groups.length - 1]!.push(item)
      groupEnd = Math.max(groupEnd, drawnEnd(item))
    } else {
      groups.push([item])
      groupEnd = drawnEnd(item)
    }
  }

  return groups.flatMap((group) => {
    const columns: LayoutItem[][] = []
    const placed = [...group]
      .sort(
        (a, b) => a.rank - b.rank || a.startMinutes - b.startMinutes || a.key.localeCompare(b.key),
      )
      .map((item) => {
        let column = columns.findIndex((others) => !others.some((other) => overlap(item, other)))
        if (column === -1) column = columns.push([]) - 1
        columns[column]!.push(item)
        return { item, column }
      })
    return placed.map(({ item, column }) => ({ ...item, column, columns: columns.length }))
  })
}
