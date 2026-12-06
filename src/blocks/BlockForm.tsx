import { useId, useRef, useState, type ReactNode } from 'react'
import { RatingSettings } from '@/ratings/RatingSettings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { EditorForm, Field } from '@/templates/fields'
import { parse } from '@/templates/helpers'
import { CompletionFields, type CompletionDraft } from './CompletionFields'
import { addMinutes, join, minutesBetween, split } from './datetime'
import { formatTime } from './format'
import { draftFrom, resolveMonthDay, resolveWeekdays } from './recurrence'
import { RecurrenceFields } from './RecurrenceFields'
import { TitleInput } from './TitleInput'
import { blockSchema, type BlockInput } from './schemas'
import type { TemplateLists } from './useTemplateLists'

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

/** An empty field has no number, which the schema reports */
const toNumber = (value: string) => (value.trim() === '' ? undefined : Number(value))

/** Toggles a value in a list */
const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

export function Chips({
  legend,
  items,
  chosen,
  onToggle,
}: {
  legend: string
  items: { id: string; name: string; color: string }[]
  chosen: string[]
  onToggle: (id: string) => void
}) {
  if (items.length === 0) return null
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <label key={item.id} className="cursor-pointer">
            <input
              type="checkbox"
              checked={chosen.includes(item.id)}
              onChange={() => onToggle(item.id)}
              className="peer sr-only"
            />
            <span
              className={cn(
                'inline-block rounded-full border-2 border-transparent px-3 py-0.5 text-sm font-medium opacity-60',
                'peer-checked:border-primary peer-checked:opacity-100 peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50',
                colorClass(item.color),
              )}
            >
              {item.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>
}

/** The form for adding or changing a block. Opens empty without a `block` */
export function BlockForm({
  block,
  startAt,
  lists,
  defaultDuration,
  submitLabel,
  typeId: startingType,
  repeatsWith,
  onceOnly,
  onSave,
  onCancel,
}: {
  /** For a new sub-block on every day of a block: that block's title. It repeats as that does */
  repeatsWith?: string
  /** For a sub-block of one day of its parent, which can be one-time even as a habit */
  onceOnly?: boolean
  block?: Block
  /** The type a new block begins as. Without one, the first in the list */
  typeId?: string
  /**
   * For a new block: when it starts, as YYYY-MM-DDTHH:mm. The end follows from the default
   * duration. A date alone gives a block with no specific time
   */
  startAt?: string
  lists: TemplateLists
  /** Minutes. Fills in the end when a start is set */
  defaultDuration: number
  submitLabel: string
  /** `initial` is what an existing block's form held when it opened, to tell what changed */
  onSave: (values: BlockInput, initial?: BlockInput) => Promise<void>
  onCancel?: () => void
}) {
  const id = useId()
  const noPriority = lists.priorities.find((priority) => priority.is_none)

  const [title, setTitle] = useState(block?.title ?? '')
  const [typeId, setTypeId] = useState(block?.type_id ?? startingType ?? lists.types[0]?.id ?? '')
  const [habitDirection, setHabitDirection] = useState(block?.habit_direction ?? 'positive')
  const [priorityId, setPriorityId] = useState(block?.priority_id ?? noPriority?.id ?? '')
  // A block with a date but no time takes part of the day, not a set time
  const dateOnly = !block && startAt?.length === 10
  const [noTime, setNoTime] = useState(dateOnly || Boolean(block?.start_date && !block.start_time))
  // A postponed block has times but no date. They are kept until it gets a new start
  const [kept, setKept] = useState(
    block && !block.start_date && block.start_time
      ? { start: block.start_time.slice(0, 5), end: block.end_time?.slice(0, 5) ?? '' }
      : null,
  )
  const [start, setStart] = useState(
    block ? join(block.start_date, block.start_time) : (startAt ?? ''),
  )
  const [end, setEnd] = useState(
    block
      ? join(block.end_date ?? (block.end_time ? block.start_date : null), block.end_time)
      : startAt && !dateOnly
        ? addMinutes(startAt, defaultDuration)
        : '',
  )
  // The last complete start. Moving the start moves the end by the same amount
  const lastStart = useRef(noTime ? '' : start)
  const [description, setDescription] = useState(block?.description ?? '')
  const [recurrence, setRecurrence] = useState(() => draftFrom(block))
  const [completion, setCompletion] = useState<CompletionDraft>({
    kind: block?.completion_kind === 'goal' ? 'goal' : 'simple',
    amount: block?.goal_amount == null ? '' : String(block.goal_amount),
    unit: block?.goal_unit ?? '',
  })
  const [askRating, setAskRating] = useState(Boolean(block?.ask_rating))
  const [ratingScaleId, setRatingScaleId] = useState(block?.rating_scale_id ?? '')
  const [tagIds, setTagIds] = useState(block?.tag_ids ?? [])
  const [categoryIds, setCategoryIds] = useState(block?.category_ids ?? [])

  function changeStart(next: string) {
    setStart(next)
    if (noTime || !next) return
    const previous = lastStart.current
    lastStart.current = next
    if (!end) setEnd(addMinutes(next, defaultDuration))
    else if (previous) setEnd(addMinutes(end, minutesBetween(previous, next)))
  }

  /** Gives a postponed block a date again, at the times it kept */
  function reschedule(date: string) {
    if (!date || !kept) return
    const next = `${date}T${kept.start}`
    setStart(next)
    if (kept.end) {
      // Times that cross midnight end the next day
      const endDay = kept.end > kept.start ? date : split(addMinutes(`${date}T00:00`, 24 * 60)).date
      setEnd(`${endDay}T${kept.end}`)
    } else {
      setEnd(addMinutes(next, defaultDuration))
    }
    lastStart.current = next
  }

  function changeNoTime(checked: boolean) {
    setNoTime(checked)
    if (checked) {
      const day = split(start).date
      setStart(day)
      const endDay = split(end).date
      // The end day is only needed for blocks that last longer than a day
      setEnd(endDay === day ? '' : endDay)
      lastStart.current = ''
    } else if (start) {
      const next = `${start}T09:00`
      setStart(next)
      setEnd(addMinutes(next, defaultDuration))
      lastStart.current = next
    } else {
      setEnd('')
    }
  }

  function recurrenceValues() {
    const startDate = split(start).date
    switch (shownRecurrence.kind) {
      case 'schedule':
        return {
          kind: 'schedule',
          every: toNumber(recurrence.every),
          unit: recurrence.unit,
          weekdays: resolveWeekdays(recurrence, startDate),
          monthDay: resolveMonthDay(recurrence, startDate),
        }
      case 'per_period':
        return { kind: 'per_period', times: toNumber(recurrence.times), period: recurrence.period }
      case 'general':
        return { kind: 'general', frequencyId: recurrence.frequencyId || (isHabit ? null : '') }
      default:
        return { kind: 'none' }
    }
  }

  // The names of the default types can't change, so this finds the Habits type reliably
  const isHabit = lists.types.some(
    (type) => type.id === typeId && type.is_default && type.name === 'Habits',
  )

  // A habit is set up once and used again, so it has no one-time kind
  const reused = isHabit && !onceOnly && !repeatsWith
  const shownRecurrence =
    reused && recurrence.kind === 'none' ? { ...recurrence, kind: 'general' as const } : recurrence

  function fields() {
    return {
      title,
      typeId,
      habitDirection: isHabit ? habitDirection : '',
      priorityId,
      startDate: split(start).date,
      endDate: split(end).date,
      startTime: !start && !end && kept ? kept.start : noTime ? '' : split(start).time,
      endTime: !start && !end && kept ? kept.end : noTime ? '' : split(end).time,
      description,
      askRating,
      ratingScaleId: ratingScaleId || null,
      tagIds,
      categoryIds,
      recurrence: recurrenceValues(),
      repeatUntil: shownRecurrence.kind === 'none' ? '' : recurrence.until,
      completion:
        completion.kind === 'goal'
          ? { kind: 'goal', amount: toNumber(completion.amount), unit: completion.unit }
          : { kind: 'simple' },
    }
  }
  const [initial] = useState(() => (block ? blockSchema.safeParse(fields()).data : undefined))

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => onSave(parse(blockSchema, fields()), initial)}
    >
      <Field label="Title" htmlFor={`${id}-title`}>
        <TitleInput id={`${id}-title`} value={title} onChange={setTitle} />
      </Field>
      <Row>
        <Field label="Type" htmlFor={`${id}-type`}>
          <select
            id={`${id}-type`}
            value={typeId}
            onChange={(event) => setTypeId(event.target.value)}
            className={selectClass}
          >
            {lists.types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority" htmlFor={`${id}-priority`}>
          <select
            id={`${id}-priority`}
            value={priorityId}
            onChange={(event) => setPriorityId(event.target.value)}
            className={selectClass}
          >
            {lists.priorities.map((priority) => (
              <option key={priority.id} value={priority.id}>
                {priority.name}
              </option>
            ))}
          </select>
        </Field>
      </Row>
      {isHabit && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Direction</legend>
          {(
            [
              ['positive', 'Positive', 'A habit you want to build'],
              ['negative', 'Negative', 'A habit you want to kick. Lower is better'],
            ] as const
          ).map(([value, label, hint]) => (
            <label key={value} className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name={`${id}-direction`}
                checked={habitDirection === value}
                onChange={() => setHabitDirection(value)}
                className="mt-1"
              />
              <span>
                <span className="font-medium">{label}</span>
                <span className="text-muted-foreground"> · {hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {kept && !start && !end && (
        <div className="flex flex-col gap-3 rounded-lg border bg-muted p-3">
          <p className="text-sm">
            Postponed. It keeps its time, {formatTime(kept.start)}
            {kept.end && ` – ${formatTime(kept.end)}`}, until it gets a new start.
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Reschedule to" htmlFor={`${id}-reschedule`}>
              <Input
                id={`${id}-reschedule`}
                type="date"
                value=""
                onChange={(event) => reschedule(event.target.value)}
              />
            </Field>
            <Button type="button" variant="outline" onClick={() => setKept(null)}>
              Clear time
            </Button>
          </div>
        </div>
      )}
      <Row>
        <Field label="Start" htmlFor={`${id}-start`}>
          <Input
            key={noTime ? 'date' : 'datetime'}
            id={`${id}-start`}
            type={noTime ? 'date' : 'datetime-local'}
            value={start}
            onChange={(event) => changeStart(event.target.value)}
          />
        </Field>
        <Field label="End" htmlFor={`${id}-end`}>
          <Input
            key={noTime ? 'date' : 'datetime'}
            id={`${id}-end`}
            type={noTime ? 'date' : 'datetime-local'}
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
        </Field>
      </Row>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={noTime}
          onChange={(event) => changeNoTime(event.target.checked)}
        />
        No specific time
      </label>
      {repeatsWith ? (
        <p className="rounded-lg border bg-muted p-3 text-sm">
          It repeats along with “{repeatsWith}”, on each of its days.
        </p>
      ) : (
        <RecurrenceFields
          habit={reused}
          draft={shownRecurrence}
          onChange={setRecurrence}
          startDate={split(start).date}
          frequencies={lists.frequencies}
        />
      )}
      <CompletionFields draft={completion} onChange={setCompletion} />
      <RatingSettings
        // Events complete on their own, so there is no moment to ask
        canAsk={!lists.types.some((t) => t.id === typeId && t.is_default && t.name === 'Events')}
        ask={askRating}
        onAsk={setAskRating}
        scaleId={ratingScaleId}
        onScale={setRatingScaleId}
      />
      <Field label="Notes" htmlFor={`${id}-notes`}>
        <textarea
          id={`${id}-notes`}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        />
      </Field>
      <Chips
        legend="Categories"
        items={lists.categories}
        chosen={categoryIds}
        onToggle={(value) => setCategoryIds(toggle(categoryIds, value))}
      />
      <Chips
        legend="Tags"
        items={lists.tags}
        chosen={tagIds}
        onToggle={(value) => setTagIds(toggle(tagIds, value))}
      />
    </EditorForm>
  )
}
