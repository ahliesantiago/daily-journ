import type { Block, BlockSort } from '@/data/blocks'
import { rhythmOf, timesPerDay } from './grouping'
import type { TemplateLists } from './useTemplateLists'

export const sorts: { value: BlockSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'changed', label: 'Recently changed' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'title_desc', label: 'Title Z–A' },
  { value: 'date', label: 'Date' },
  { value: 'often', label: 'How often' },
]

const newestFirst = (a: Block, b: Block) => b.created_at.localeCompare(a.created_at)
const byTitle = (a: Block, b: Block) =>
  a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })

/** When a block starts, or nothing for a block without a date */
const startOf = (block: Block) =>
  block.start_date ? `${block.start_date}T${block.start_time ?? ''}` : null

/**
 * Puts blocks in a sort's order. The database already orders what it sends, but a few lists are
 * put together from more than one query, and how often a block repeats is only known here.
 * For how often, ones with a set rhythm come first, the most often first. Ones with a
 * frequency from Templates follow, in the reverse of its order there, which runs from least
 * often by default. Blocks that don't repeat come last
 */
export function sortBlocks(items: Block[], sort: BlockSort, lists: TemplateLists | undefined) {
  const at = (block: Block) =>
    lists?.frequencies.findIndex((frequency) => frequency.id === block.frequency_id) ?? -1
  const rank = (block: Block) =>
    rhythmOf(block) === 'custom' ? 1 : rhythmOf(block) === null ? 2 : 0

  const compare: Record<BlockSort, (a: Block, b: Block) => number> = {
    newest: newestFirst,
    oldest: (a, b) => -newestFirst(a, b),
    changed: (a, b) => b.updated_at.localeCompare(a.updated_at) || newestFirst(a, b),
    title: (a, b) => byTitle(a, b) || newestFirst(a, b),
    title_desc: (a, b) => byTitle(b, a) || newestFirst(a, b),
    date: (a, b) => {
      const [first, second] = [startOf(a), startOf(b)]
      if (first === second) return newestFirst(a, b)
      if (first === null) return 1
      if (second === null) return -1
      return first.localeCompare(second)
    },
    often: (a, b) =>
      rank(a) - rank(b) || timesPerDay(b) - timesPerDay(a) || at(b) - at(a) || byTitle(a, b),
  }
  return [...items].sort(compare[sort])
}
