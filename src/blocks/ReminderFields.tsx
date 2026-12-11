import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { describeLead, leadUnits, presetLeads, type LeadUnit } from '@/notifications/leadTime'
import type { ReminderDraft } from './reminder'
import { Field } from '@/templates/fields'

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

/**
 * When a block reminds. A timed block picks how long before it starts. One without a time
 * picks a time of day, or none
 */
export function ReminderFields({
  timed,
  draft,
  onChange,
  defaultMinutes,
}: {
  timed: boolean
  draft: ReminderDraft
  onChange: (draft: ReminderDraft) => void
  /** The lead time from Settings */
  defaultMinutes: number
}) {
  const id = useId()
  const change = (changes: Partial<ReminderDraft>) => onChange({ ...draft, ...changes })

  if (!timed) {
    return (
      <Field label="Reminder time" htmlFor={`${id}-at`}>
        <Input
          id={`${id}-at`}
          type="time"
          value={draft.at}
          onChange={(event) => change({ at: event.target.value })}
        />
        <span className="text-xs text-muted-foreground">
          Leave it empty for no reminder. Repeating blocks remind on each of their days.
        </span>
      </Field>
    )
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Reminder" htmlFor={`${id}-lead`}>
        <select
          id={`${id}-lead`}
          value={draft.choice}
          onChange={(event) => change({ choice: event.target.value })}
          className={selectClass}
        >
          <option value="default">Default ({describeLead(defaultMinutes)})</option>
          {presetLeads.map((minutes) => (
            <option key={minutes} value={String(minutes)}>
              {describeLead(minutes)}
            </option>
          ))}
          <option value="custom">Custom…</option>
          <option value="off">No reminder</option>
        </select>
      </Field>
      {draft.choice === 'custom' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="How long before" htmlFor={`${id}-amount`}>
            <Input
              id={`${id}-amount`}
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.amount}
              onChange={(event) => change({ amount: event.target.value })}
            />
          </Field>
          <Field label="Unit" htmlFor={`${id}-unit`}>
            <select
              id={`${id}-unit`}
              value={draft.unit}
              onChange={(event) => change({ unit: event.target.value as LeadUnit })}
              className={selectClass}
            >
              {leadUnits.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
    </div>
  )
}
