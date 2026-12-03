import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Field } from '@/templates/fields'

export interface CompletionDraft {
  kind: 'simple' | 'goal'
  amount: string
  unit: string
}

/** Suggestions only. Any unit can be typed */
const unitSuggestions = ['times', 'minutes', 'hours', 'km', 'miles', 'pages', '%']

export function CompletionFields({
  draft,
  onChange,
}: {
  draft: CompletionDraft
  onChange: (draft: CompletionDraft) => void
}) {
  const id = useId()
  const set = (changes: Partial<CompletionDraft>) => onChange({ ...draft, ...changes })

  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">Completion</legend>
      <Field label="Counts as done when" htmlFor={`${id}-kind`}>
        <select
          id={`${id}-kind`}
          value={draft.kind}
          onChange={(event) => set({ kind: event.target.value as CompletionDraft['kind'] })}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        >
          <option value="simple">It is marked as completed</option>
          <option value="goal">It reaches a goal</option>
        </select>
      </Field>
      {draft.kind === 'goal' && (
        <div className="grid grid-cols-2 gap-4 [&>*]:min-w-0">
          <Field label="Goal" htmlFor={`${id}-amount`}>
            <Input
              id={`${id}-amount`}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={draft.amount}
              onChange={(event) => set({ amount: event.target.value })}
            />
          </Field>
          <Field label="Goal unit" htmlFor={`${id}-unit`}>
            <Input
              id={`${id}-unit`}
              list={`${id}-units`}
              placeholder="times, minutes, km…"
              value={draft.unit}
              onChange={(event) => set({ unit: event.target.value })}
            />
            <datalist id={`${id}-units`}>
              {unitSuggestions.map((unit) => (
                <option key={unit} value={unit} />
              ))}
            </datalist>
          </Field>
        </div>
      )}
    </fieldset>
  )
}
