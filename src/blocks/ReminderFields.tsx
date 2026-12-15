import { Bell, X } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { describeLead, leadUnits, presetLeads, type LeadUnit } from '@/notifications/leadTime'
import type { ReminderDraft } from './reminder'
import { Field } from '@/templates/fields'

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

/**
 * Brings back a reminder that was taken off. It keeps the reminder's heading and width, so the
 * form doesn't shift
 */
function AddReminder({ onClick }: { onClick: () => void }) {
  return (
    <div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Reminder</span>
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full justify-start"
          onClick={onClick}
        >
          <Bell aria-hidden />
          Add reminder
        </Button>
      </div>
    </div>
  )
}

/** Takes the reminder off */
function RemoveReminder({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Remove reminder"
      className="size-9 shrink-0"
      onClick={onClick}
    >
      <X aria-hidden />
    </Button>
  )
}

/**
 * When a block reminds. A timed block picks how long before it starts. One without a time
 * picks a time of day. Either can be taken off with its X, and added back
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
  // A block without a time has no reminder until a time is given, so the field waits to be asked for
  const [adding, setAdding] = useState(false)

  if (!timed) {
    if (!draft.at && !adding) return <AddReminder onClick={() => setAdding(true)} />
    return (
      <Field label="Reminder time" htmlFor={`${id}-at`}>
        <div className="flex items-center gap-1">
          <Input
            id={`${id}-at`}
            type="time"
            autoFocus={adding}
            value={draft.at}
            onChange={(event) => change({ at: event.target.value })}
          />
          <RemoveReminder
            onClick={() => {
              change({ at: '' })
              setAdding(false)
            }}
          />
        </div>
        <span className="text-xs text-muted-foreground">
          Repeating blocks remind on each of their days.
        </span>
      </Field>
    )
  }
  if (draft.choice === 'off') {
    return <AddReminder onClick={() => change({ choice: 'default' })} />
  }
  return (
    <div className="flex flex-col gap-3">
      <Field label="Reminder" htmlFor={`${id}-lead`}>
        <div className="flex items-center gap-1">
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
          </select>
          <RemoveReminder onClick={() => change({ choice: 'off' })} />
        </div>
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
