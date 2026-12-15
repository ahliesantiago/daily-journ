import type { Block } from '@/data/blocks'
import type { GroupOrder } from '@/data/settings'
import { parseRule, type Period, type Unit } from './recurrence'
import type { TemplateLists } from './useTemplateLists'

/**
 * What blocks are grouped by in the views of the Blocks page. Frequency is only for repeating
 * blocks
 */
export type GroupBy = 'none' | 'priority' | 'type' | 'category' | 'frequency'

export const groupings: { value: GroupBy; label: string }[] = [
  { value: 'none', label: 'No grouping' },
  { value: 'priority', label: 'Priority' },
  { value: 'type', label: 'Type' },
  { value: 'category', label: 'Category' },
  { value: 'frequency', label: 'Frequency' },
]

/** Days in each length of time, to compare how often blocks repeat */
const daysIn: Record<Unit, number> = { hour: 1 / 24, day: 1, week: 7, month: 30.44, year: 365.25 }

/** How often a repeating block comes, by its rhythm: an hour, a day and so on, or a frequency */
export function rhythmOf(block: Block): Unit | 'custom' | null {
  if (block.recurrence_kind === 'schedule') return parseRule(block.recurrence_rule)?.unit ?? null
  if (block.recurrence_kind === 'per_period') return (block.period as Period | null) ?? null
  if (block.recurrence_kind === 'general') return 'custom'
  return null
}

/** About how many times a day a block with a set rhythm comes, so they can be compared */
export function timesPerDay(block: Block) {
  if (block.recurrence_kind === 'schedule') {
    const rule = parseRule(block.recurrence_rule)
    if (!rule?.unit) return 0
    // A weekly block on several weekdays comes once on each
    const each = rule.unit === 'week' ? Math.max(1, rule.weekdays?.length ?? 1) : 1
    return each / ((rule.every ?? 1) * daysIn[rule.unit])
  }
  if (block.recurrence_kind === 'per_period' && block.period) {
    return (block.times_per_period ?? 1) / daysIn[block.period as Period]
  }
  return 0
}

const rhythmGroups: { key: Unit; label: string }[] = [
  { key: 'hour', label: 'Hourly' },
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
  { key: 'year', label: 'Yearly' },
]

/**
 * Repeating blocks by their rhythm, the most often first in each group. Ones with a frequency
 * from Templates share a group, in the reverse of its order there, which runs from least often
 * by default. Blocks that don't repeat are left out
 */
function byFrequency(items: Block[], lists: TemplateLists): Group[] {
  const byTitle = (a: Block, b: Block) => a.title.localeCompare(b.title)
  const rated = rhythmGroups.map(({ key, label }) => ({
    key,
    label,
    items: items
      .filter((block) => rhythmOf(block) === key)
      .sort((a, b) => timesPerDay(b) - timesPerDay(a) || byTitle(a, b)),
  }))
  const at = (block: Block) =>
    lists.frequencies.findIndex((frequency) => frequency.id === block.frequency_id)
  const custom = items
    .filter((block) => rhythmOf(block) === 'custom')
    .sort((a, b) => at(b) - at(a) || byTitle(a, b))
  return [...rated, { key: 'custom', label: 'Custom frequencies', items: custom }]
}

export interface Group {
  key: string
  label: string
  /** A color name, for categories */
  color?: string
  items: Block[]
}

/** The key of blocks that have no category */
export const noCategory = '__none'

/** Puts things in the saved order. Ones not in it follow, in the order they came */
export function inOrder<T extends { id: string }>(things: T[], saved: string[] = []) {
  const at = (id: string) => {
    const index = saved.indexOf(id)
    return index === -1 ? saved.length : index
  }
  return [...things].sort((a, b) => at(a.id) - at(b.id))
}

/**
 * The blocks in groups. Priorities keep the order set under Templates, and types and
 * categories the order the user chose. With `keepEmpty`, a group with nothing in it stays,
 * as a column of a board does
 */
export function groupBlocks(
  items: Block[],
  by: GroupBy,
  lists: TemplateLists,
  order: GroupOrder,
  keepEmpty: boolean,
): Group[] {
  let groups: Group[]
  if (by === 'priority') {
    const none = lists.priorities.find((priority) => priority.is_none)
    groups = [...lists.priorities]
      .sort((a, b) => a.position - b.position)
      .map((priority) => ({
        key: priority.id,
        label: priority.name,
        items: items.filter(
          (block) =>
            block.priority_id === priority.id || (!block.priority_id && priority.id === none?.id),
        ),
      }))
  } else if (by === 'type') {
    groups = inOrder(lists.types, order.type).map((type) => ({
      key: type.id,
      label: type.name,
      items: items.filter((block) => block.type_id === type.id),
    }))
  } else if (by === 'category') {
    groups = [
      ...inOrder(lists.categories, order.category).map((category) => ({
        key: category.id,
        label: category.name,
        color: category.color,
        items: items.filter((block) => block.category_ids.includes(category.id)),
      })),
      {
        key: noCategory,
        label: 'No category',
        items: items.filter((block) => block.category_ids.length === 0),
      },
    ]
  } else if (by === 'frequency') {
    groups = byFrequency(items, lists)
  } else {
    groups = [{ key: 'all', label: 'All blocks', items }]
  }
  return keepEmpty ? groups : groups.filter((group) => group.items.length > 0)
}

/** What a block is missing before it counts as organized */
export type Missing = 'category' | 'priority' | 'schedule'

export function missingOf(block: Block, lists: TemplateLists): Missing[] {
  const none = lists.priorities.find((priority) => priority.is_none)
  const missing: Missing[] = []
  if (block.category_ids.length === 0) missing.push('category')
  if (!block.priority_id || block.priority_id === none?.id) missing.push('priority')
  // Repeating blocks without a date of their own have a rhythm instead
  if (!block.start_date && block.recurrence_kind === 'none') missing.push('schedule')
  return missing
}
