import type { Block } from '@/data/blocks'
import { buildRule, parseRule } from './recurrence'
import type { BlockInput } from './schemas'

/** A saved block as the form would give it */
export function inputOf(block: Block): BlockInput {
  return {
    title: block.title,
    typeId: block.type_id,
    habitDirection: block.habit_direction as BlockInput['habitDirection'],
    priorityId: block.priority_id,
    startDate: block.start_date,
    endDate: block.end_date,
    startTime: block.start_time?.slice(0, 5) ?? null,
    endTime: block.end_time?.slice(0, 5) ?? null,
    description: block.description,
    askRating: Boolean(block.ask_rating),
    ratingScaleId: block.rating_scale_id ?? null,
    icon: block.icon ?? null,
    tagIds: block.tag_ids,
    categoryIds: block.category_ids,
    goalIds: block.goal_ids ?? [],
    recurrence: recurrenceOf(block),
    repeatUntil: block.repeat_until,
    completion:
      block.completion_kind === 'goal'
        ? { kind: 'goal', amount: block.goal_amount!, unit: block.goal_unit! }
        : { kind: 'simple' },
    reminder: {
      off: block.reminder_off,
      before: block.remind_before,
      at: block.remind_at?.slice(0, 5) ?? null,
    },
  }
}

export function recurrenceOf(block: Block): BlockInput['recurrence'] {
  switch (block.recurrence_kind) {
    case 'schedule': {
      const rule = parseRule(block.recurrence_rule)
      return {
        kind: 'schedule',
        every: rule?.every ?? 1,
        unit: rule?.unit ?? 'day',
        weekdays: rule?.weekdays ?? [],
        monthDay: rule?.monthDay ?? 1,
      }
    }
    case 'per_period':
      return {
        kind: 'per_period',
        times: block.times_per_period!,
        period: block.period as 'day' | 'week' | 'month',
        countsBy: block.counts_by as 'day' | 'instance',
      }
    case 'general':
      return { kind: 'general', frequencyId: block.frequency_id }
    default:
      return { kind: 'none' }
  }
}

/** The same text for two inputs that repeat the same way */
export function repeatKey({ recurrence, repeatUntil }: BlockInput) {
  if (recurrence.kind === 'none') return 'none'
  const how = recurrence.kind === 'schedule' ? buildRule(recurrence) : recurrence
  return JSON.stringify([recurrence.kind, how, repeatUntil])
}
