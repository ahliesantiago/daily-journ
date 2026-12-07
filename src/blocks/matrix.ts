import type { Block } from '@/data/blocks'
import { addDays } from '@/calendar/dates'
import type { Priority } from '@/data/templates'

/** The four parts of the Eisenhower matrix */
export type Quadrant = 'first' | 'plan' | 'quick' | 'later'

export const quadrants: { value: Quadrant; title: string; hint: string }[] = [
  { value: 'first', title: 'Do first', hint: 'Important and urgent' },
  { value: 'plan', title: 'Plan', hint: 'Important, not urgent' },
  { value: 'quick', title: 'Quick or hand off', hint: 'Urgent, not important' },
  { value: 'later', title: 'Later', hint: 'Neither' },
]

export interface MatrixRules {
  /** The priorities that count as important. Null: the first two, by their order */
  important: string[] | null
  /** Dated within this many days, or earlier, counts as urgent */
  urgentDays: number
}

/** The priorities that count as important: the ones chosen, or the first two that aren't None */
export function importantPriorities(priorities: Priority[], chosen: string[] | null) {
  if (chosen) return new Set(chosen)
  return new Set(
    [...priorities]
      .filter((priority) => !priority.is_none)
      .sort((a, b) => a.position - b.position)
      .slice(0, 2)
      .map((priority) => priority.id),
  )
}

/** Where a block belongs. A block with no date is never urgent */
export function quadrantOf(
  block: Block,
  today: string,
  rules: MatrixRules,
  priorities: Priority[],
): Quadrant {
  const important = Boolean(
    block.priority_id && importantPriorities(priorities, rules.important).has(block.priority_id),
  )
  const due = block.end_date ?? block.start_date
  const urgent = due !== null && due <= addDays(today, rules.urgentDays)
  if (important) return urgent ? 'first' : 'plan'
  return urgent ? 'quick' : 'later'
}

/** The blocks the matrix shows: one-time blocks still open. Repeating ones have no due date */
export const inMatrix = (block: Block) =>
  block.recurrence_kind === 'none' &&
  block.status !== 'completed' &&
  block.status !== 'cancelled' &&
  !block.auto_completes
