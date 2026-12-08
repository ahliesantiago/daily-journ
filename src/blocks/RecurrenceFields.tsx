import { useId } from 'react'
import { Input } from '@/components/ui/input'
import type { Frequency } from '@/data/templates'
import { cn } from '@/lib/utils'
import { Field } from '@/templates/fields'
import {
  lastDayOfMonth,
  periods,
  resolveMonthDay,
  resolveWeekdays,
  unitName,
  units,
  weekdayNames,
  weekdays,
  type Counting,
  type Period,
  type RecurrenceDraft,
  type RecurrenceKind,
  type Unit,
} from './recurrence'

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

const kinds: { value: RecurrenceKind; label: string }[] = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'schedule', label: 'On a schedule' },
  { value: 'per_period', label: 'A number of times per period' },
  { value: 'general', label: 'Without a fixed schedule' },
]

const monthDays = [
  ...Array.from({ length: 31 }, (_, index) => ({ value: index + 1, label: String(index + 1) })),
  { value: lastDayOfMonth, label: 'Last day' },
]

/** How a block repeats. The weekday and day of the month follow the start date until chosen */
export function RecurrenceFields({
  draft,
  onChange,
  startDate,
  frequencies,
  habit,
  asksCounting,
}: {
  /** A habit is used again and again, so it is never one-time, and needs no frequency */
  habit?: boolean
  /** Whether it is counted in times, so that doing it twice in a day may count twice */
  asksCounting?: boolean
  draft: RecurrenceDraft
  onChange: (draft: RecurrenceDraft) => void
  /** The block's start date, as YYYY-MM-DD, or empty */
  startDate: string
  frequencies: Frequency[]
}) {
  const id = useId()
  const set = (changes: Partial<RecurrenceDraft>) => onChange({ ...draft, ...changes })
  const every = Number(draft.every)
  const chosenWeekdays = resolveWeekdays(draft, startDate)

  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">Repeat</legend>
      <Field label="Repeats" htmlFor={`${id}-kind`}>
        <select
          id={`${id}-kind`}
          value={draft.kind}
          onChange={(event) => set({ kind: event.target.value as RecurrenceKind })}
          className={selectClass}
        >
          {kinds
            .filter(({ value }) => !habit || value !== 'none')
            .map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </select>
      </Field>

      {draft.kind === 'schedule' && (
        <>
          <div className="grid grid-cols-2 gap-4 [&>*]:min-w-0">
            <Field label="Every" htmlFor={`${id}-every`}>
              <Input
                id={`${id}-every`}
                type="number"
                inputMode="numeric"
                min={1}
                value={draft.every}
                onChange={(event) => set({ every: event.target.value })}
              />
            </Field>
            <Field label="Unit" htmlFor={`${id}-unit`}>
              <select
                id={`${id}-unit`}
                value={draft.unit}
                onChange={(event) => set({ unit: event.target.value as Unit })}
                className={selectClass}
              >
                {units.map((unit) => (
                  <option key={unit} value={unit}>
                    {unitName(unit, every)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {draft.unit === 'week' && (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">On</legend>
              <div className="flex flex-wrap gap-2">
                {weekdays.map((day) => (
                  <label key={day} className="cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chosenWeekdays.includes(day)}
                      onChange={(event) =>
                        set({
                          weekdays: weekdays.filter((item) =>
                            item === day ? event.target.checked : chosenWeekdays.includes(item),
                          ),
                        })
                      }
                      className="peer sr-only"
                    />
                    <span
                      className={cn(
                        'flex h-9 min-w-12 items-center justify-center rounded-md border px-2 text-sm',
                        'peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground',
                        'peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50',
                      )}
                    >
                      {weekdayNames[day]}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {draft.unit === 'month' && (
            <Field label="Day of the month" htmlFor={`${id}-month-day`}>
              <select
                id={`${id}-month-day`}
                value={resolveMonthDay(draft, startDate)}
                onChange={(event) => set({ monthDay: Number(event.target.value) })}
                className={selectClass}
              >
                {monthDays.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </>
      )}

      {draft.kind === 'per_period' && (
        <div className="grid grid-cols-2 gap-4 [&>*]:min-w-0">
          <Field label="Times" htmlFor={`${id}-times`}>
            <Input
              id={`${id}-times`}
              type="number"
              inputMode="numeric"
              min={1}
              value={draft.times}
              onChange={(event) => set({ times: event.target.value })}
            />
          </Field>
          <Field label="Per" htmlFor={`${id}-period`}>
            <select
              id={`${id}-period`}
              value={draft.period}
              onChange={(event) => set({ period: event.target.value as Period })}
              className={selectClass}
            >
              {periods.map((period) => (
                <option key={period} value={period}>
                  {period}
                </option>
              ))}
            </select>
          </Field>
          {asksCounting && draft.period !== 'day' && (
            <div className="col-span-2">
              <Field label="Done more than once in a day" htmlFor={`${id}-counts-by`}>
                <select
                  id={`${id}-counts-by`}
                  value={draft.countsBy}
                  onChange={(event) => set({ countsBy: event.target.value as Counting })}
                  className={selectClass}
                >
                  <option value="day">Count it once</option>
                  <option value="instance">Count every time</option>
                </select>
              </Field>
            </div>
          )}
        </div>
      )}

      {draft.kind === 'general' &&
        (frequencies.length === 0 && !habit ? (
          <p className="text-sm text-muted-foreground">
            Add a frequency under Templates first, such as “Occasionally”.
          </p>
        ) : (
          <Field label={habit ? 'How often (optional)' : 'How often'} htmlFor={`${id}-frequency`}>
            <select
              id={`${id}-frequency`}
              value={draft.frequencyId}
              onChange={(event) => set({ frequencyId: event.target.value })}
              className={selectClass}
            >
              <option value="">{habit ? 'Not specified' : 'Choose…'}</option>
              {frequencies.map((frequency) => (
                <option key={frequency.id} value={frequency.id}>
                  {frequency.name}
                </option>
              ))}
            </select>
          </Field>
        ))}

      {draft.kind !== 'none' && (
        <Field label="Repeat until (optional)" htmlFor={`${id}-until`}>
          <Input
            id={`${id}-until`}
            type="date"
            className="max-w-full min-w-0"
            value={draft.until}
            onChange={(event) => set({ until: event.target.value })}
          />
        </Field>
      )}
    </fieldset>
  )
}
