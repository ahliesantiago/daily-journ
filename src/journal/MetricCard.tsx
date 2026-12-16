import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { metricEntries, type MetricEntry } from '@/data/metrics'
import type { Metric } from '@/data/templates'
import { cn } from '@/lib/utils'
import { offeredOf } from '@/metrics/options'
import { colorClass, swatches, tintClass, type ColorName } from '@/templates/colors'
import { useChange } from '@/templates/helpers'
import { iconChoice } from '@/templates/icons'

function Choice({
  label,
  name,
  pressed,
  color,
  onClick,
}: {
  label: string
  name: string
  pressed: boolean
  /** An option's own color: a dot beside its name, filling the button once chosen */
  color?: ColorName
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-md border bg-card px-2.5 text-sm',
        'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        pressed &&
          (color
            ? cn(colorClass(color), 'border-transparent font-medium ring-2 ring-primary')
            : 'border-primary bg-primary text-primary-foreground'),
      )}
    >
      {color && !pressed && (
        <span aria-hidden className={cn('size-2.5 rounded-full', swatches[color])} />
      )}
      {label}
    </button>
  )
}

/** One metric on one day: its value, and a note. A day holds one value, which can be changed */
export function MetricCard({
  metric,
  day,
  entry,
}: {
  metric: Metric
  day: string
  entry: MetricEntry | undefined
}) {
  const id = useId()
  const save = useChange('metric_entries', metricEntries.save)
  const remove = useChange('metric_entries', metricEntries.remove)
  const [typed, setTyped] = useState(entry && metric.kind === 'number' ? String(entry.value) : '')
  const [note, setNote] = useState(entry?.note ?? '')
  const [noting, setNoting] = useState(Boolean(entry?.note))
  const [error, setError] = useState('')
  // Empty, or a name this version doesn't know, means no icon
  const look = iconChoice(metric.icon)
  const value = entry ? Number(entry.value) : null

  async function attempt(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }
  const record = (next: number, withNote = note) =>
    attempt(() => save(metric.id, day, next, withNote.trim()))
  const clear = () =>
    attempt(async () => {
      await remove(metric.id, day)
      setTyped('')
      setNote('')
      setNoting(false)
    })
  /** Pressing the chosen value again takes it away */
  const choose = (next: number) => void (value === next ? clear() : record(next))

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = Number(typed)
    if (typed.trim() === '' || !Number.isFinite(next)) setError('Enter a number')
    else void record(next)
  }

  return (
    <li
      aria-label={metric.name}
      className={cn(
        'flex flex-col gap-2 rounded-xl border px-3 py-2.5',
        tintClass(metric.color) ?? 'bg-card',
      )}
    >
      <div className="flex h-6 items-center gap-2">
        {look && <look.icon aria-hidden className="size-4 text-muted-foreground" />}
        <h3 className="font-medium">{metric.name}</h3>
        <div className="ml-auto flex gap-1">
          {!noting && (
            <Button variant="link" size="xs" onClick={() => setNoting(true)}>
              Add note
            </Button>
          )}
          {value !== null && (
            <Button variant="ghost" size="xs" onClick={() => void clear()}>
              Clear
            </Button>
          )}
        </div>
      </div>
      {metric.kind === 'rating' && (
        <div role="group" aria-label={`${metric.name} rating`} className="flex flex-wrap gap-1.5">
          {Array.from({ length: metric.rating_max! }, (_, index) => index + 1).map((step) => (
            <Choice
              key={step}
              label={String(step)}
              name={`${step} of ${metric.rating_max}`}
              pressed={value === step}
              onClick={() => choose(step)}
            />
          ))}
        </div>
      )}
      {metric.kind === 'yes_no' && (
        <div role="group" aria-label={`${metric.name} answer`} className="flex gap-1.5">
          <Choice label="Yes" name="Yes" pressed={value === 1} onClick={() => choose(1)} />
          <Choice label="No" name="No" pressed={value === 0} onClick={() => choose(0)} />
        </div>
      )}
      {metric.kind === 'choice' && (
        <div role="group" aria-label={`${metric.name} choice`} className="flex flex-wrap gap-1.5">
          {offeredOf(metric).map((option) => (
            <Choice
              key={option.id}
              label={option.label}
              name={option.label}
              color={option.color}
              pressed={value === option.id}
              onClick={() => choose(option.id)}
            />
          ))}
          {/* A day keeps an option removed since, until another is chosen */}
          {value !== null && !offeredOf(metric).some((option) => option.id === value) && (
            <Choice
              label="Removed option"
              name="Removed option"
              color="gray"
              pressed
              onClick={() => void clear()}
            />
          )}
        </div>
      )}
      {metric.kind === 'number' && (
        <form noValidate onSubmit={submit} className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="decimal"
            step="any"
            aria-label={`${metric.name} value`}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-9 w-28"
          />
          {metric.unit && <span className="text-sm text-muted-foreground">{metric.unit}</span>}
          <Button type="submit" size="sm" variant="outline" className="ml-auto">
            Save
          </Button>
        </form>
      )}
      {noting && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="sr-only">
            {metric.name} note
          </label>
          <textarea
            id={id}
            rows={2}
            maxLength={2000}
            placeholder="Note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
          />
          {value === null ? (
            <p className="text-xs text-muted-foreground">Record a value to save the note.</p>
          ) : (
            note.trim() !== (entry?.note ?? '') && (
              <Button
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => void record(value)}
              >
                Save note
              </Button>
            )
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}
