import type { Block } from '@/data/blocks'
import type { BlockInput } from './schemas'
import { leadUnits, presetLeads, splitLead, type LeadUnit } from '@/notifications/leadTime'

/** What the reminder fields hold. `choice` is a preset's minutes, or default, off or custom */
export interface ReminderDraft {
  choice: string
  amount: string
  unit: LeadUnit
  at: string
}

export function reminderDraft(block: Block | undefined): ReminderDraft {
  const before = block?.remind_before ?? null
  const preset = before !== null && (presetLeads as readonly number[]).includes(before)
  const custom = before !== null && !preset ? splitLead(before) : null
  return {
    choice: block?.reminder_off
      ? 'off'
      : before === null
        ? 'default'
        : preset
          ? String(before)
          : 'custom',
    amount: custom ? String(custom.amount) : '',
    unit: custom?.unit ?? 'minutes',
    at: block?.remind_at?.slice(0, 5) ?? '',
  }
}

/** The values for the form. An empty custom amount has no number, which the schema reports */
export function reminderValues({ choice, amount, unit, at }: ReminderDraft) {
  const perUnit = leadUnits.find((item) => item.value === unit)!.minutes
  const before =
    choice === 'default' || choice === 'off'
      ? null
      : choice === 'custom'
        ? amount.trim() === ''
          ? undefined
          : Number(amount) * perUnit
        : Number(choice)
  return { off: choice === 'off', before, at }
}

/** When a block reminds, as saved. The same for every day of a repeating block */
export const reminderColumns = ({ reminder }: BlockInput) => ({
  reminder_off: reminder.off,
  remind_before: reminder.before,
  remind_at: reminder.at,
})
