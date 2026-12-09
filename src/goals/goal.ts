import { z } from 'zod'
import { daysBetween } from '@/calendar/dates'
import type { ChecklistItem, Goal } from '@/data/goals'

export const goalSchema = z.object({
  title: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  description: z.string().max(5000, 'Use 5000 characters or fewer'),
  target_date: z.string().nullable(),
  parent_id: z.string().nullable(),
})

/** How a target date stands from today, such as "Due in 3 days" or "2 days overdue" */
export function dueLabel(targetDate: string, today: string) {
  const days = daysBetween(today, targetDate)
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days > 1) return `Due in ${days} days`
  return days === -1 ? '1 day overdue' : `${-days} days overdue`
}

export const overdue = (goal: Goal, today: string) =>
  goal.status === 'active' && goal.target_date !== null && goal.target_date < today

/** The items inside an item */
export const subItemsOf = (all: Goal[], id: string) => all.filter((goal) => goal.parent_id === id)

/** Its checklist, in order */
export const checklistOf = (items: ChecklistItem[], goalId: string) =>
  items.filter((item) => item.goal_id === goalId)

/** "3 of 5" for a checklist, or empty without one */
export function checklistCount(items: ChecklistItem[]) {
  if (items.length === 0) return ''
  return `${items.filter((item) => item.done).length} of ${items.length}`
}
