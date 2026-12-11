import { useQuery } from '@tanstack/react-query'
import { useId, useRef, useState, type ReactNode } from 'react'
import { RatingSettings } from '@/ratings/RatingSettings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Block } from '@/data/blocks'
import { goals } from '@/data/goals'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { EditorForm, Field } from '@/templates/fields'
import { parse } from '@/templates/helpers'
import { IconPicker } from '@/templates/IconPicker'
import { iconChoice, type IconName } from '@/templates/icons'
import { CompletionFields, type CompletionDraft } from './CompletionFields'
import { addDays, daysBetween } from '@/calendar/dates'
import { allDayEnd, allDayStart } from './allDay'
import { addMinutes, minutesBetween, split } from './datetime'
import { draftFrom, resolveMonthDay, resolveWeekdays } from './recurrence'
import { RecurrenceFields } from './RecurrenceFields'
import { reminderDraft, reminderValues } from './reminder'
import { ReminderFields } from './ReminderFields'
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
  startFrom,
  startAt,
  lists,
  defaultDuration,
  submitLabel,
  typeId: startingType,
  goalIds: startingGoals,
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
  /** For a new block that starts as a copy of another: what it copies. Nothing is saved yet */
  startFrom?: Block
  /** The type a new block begins as. Without one, the first in the list */
  typeId?: string
  /** The Goals & Projects items a new block begins linked to */
  goalIds?: string[]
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
  // What the fields start with: the block being changed, or the one being copied
  const source = block ?? startFrom
  const noPriority = lists.priorities.find((priority) => priority.is_none)

  const [title, setTitle] = useState(source?.title ?? '')
  const [typeId, setTypeId] = useState(source?.type_id ?? startingType ?? lists.types[0]?.id ?? '')
  const [habitDirection, setHabitDirection] = useState(source?.habit_direction ?? 'positive')
  const [priorityId, setPriorityId] = useState(source?.priority_id ?? noPriority?.id ?? '')
  // A date without a time takes part of the day, not a set time. A time without a date
  // belongs to a postponed block, which keeps its time until it gets a new date
  const [startDate, setStartDate] = useState(
    source ? (source.start_date ?? '') : split(startAt ?? '').date,
  )
  const [startTime, setStartTime] = useState(
    source ? (source.start_time?.slice(0, 5) ?? '') : split(startAt ?? '').time,
  )
  // The end date is the start date until it is changed
  const [endDate, setEndDate] = useState(
    source
      ? (source.end_date ?? source.start_date ?? '')
      : startAt && startAt.length > 10
        ? split(addMinutes(startAt, defaultDuration)).date
        : (startAt ?? ''),
  )
  const [endTime, setEndTime] = useState(
    source
      ? (source.end_time?.slice(0, 5) ?? '')
      : startAt && startAt.length > 10
        ? split(addMinutes(startAt, defaultDuration)).time
        : '',
  )
  // The last complete start. Moving the start moves the end by the same amount
  const lastStart = useRef(startDate && startTime ? `${startDate}T${startTime}` : '')
  const [description, setDescription] = useState(source?.description ?? '')
  const [recurrence, setRecurrence] = useState(() => draftFrom(source))
  const [completion, setCompletion] = useState<CompletionDraft>({
    kind: source?.completion_kind === 'goal' ? 'goal' : 'simple',
    amount: source?.goal_amount == null ? '' : String(source.goal_amount),
    unit: source?.goal_unit ?? '',
  })
  const [askRating, setAskRating] = useState(Boolean(source?.ask_rating))
  const [ratingScaleId, setRatingScaleId] = useState(source?.rating_scale_id ?? '')
  // A name this version doesn't know is kept until another is chosen
  const [icon, setIcon] = useState(source?.icon ?? '')
  const [tagIds, setTagIds] = useState(source?.tag_ids ?? [])
  const [reminder, setReminder] = useState(() => reminderDraft(source))
  const settings = useSettings().data
  // A new block starts in the default category
  const defaultCategory = settings?.defaultCategoryId
  const [categoryIds, setCategoryIds] = useState(
    source?.category_ids ??
      (defaultCategory && lists.categories.some((item) => item.id === defaultCategory)
        ? [defaultCategory]
        : []),
  )
  const [goalIds, setGoalIds] = useState(source?.goal_ids ?? startingGoals ?? [])
  const allGoals = useQuery({ queryKey: ['goals'], queryFn: goals.list })
  // Active items to choose from, and any finished one it is already linked to
  const goalChoices = (allGoals.data ?? [])
    .filter((goal) => goal.status === 'active' || goalIds.includes(goal.id))
    .map((goal) => ({ id: goal.id, name: goal.title, color: 'gray' }))

  /** Puts the end after the start: at the default duration, or as far from it as before */
  function followStart(joined: string, previous: string) {
    let end: { date: string; time: string } | null = null
    if (!endTime) end = split(addMinutes(joined, defaultDuration))
    else if (previous) {
      const before = `${endDate || split(previous).date}T${endTime}`
      end = split(addMinutes(before, minutesBetween(previous, joined)))
    }
    if (!end) return
    setEndTime(end.time)
    setEndDate(end.date)
  }

  function changeStartDate(next: string) {
    const before = startDate
    setStartDate(next)
    if (!next) {
      // An end date needs a start date
      setEndDate('')
      lastStart.current = ''
      return
    }
    if (before && endDate) {
      // Moving the start moves the end day along with it
      setEndDate(addDays(endDate, daysBetween(before, next)))
    } else {
      // A postponed block's times that cross midnight end the next day
      const overnight = startTime && endTime && endTime <= startTime
      setEndDate(overnight ? addDays(next, 1) : next)
    }
    if (startTime) {
      const joined = `${next}T${startTime}`
      const previous = lastStart.current
      lastStart.current = joined
      if (!endTime) followStart(joined, previous)
    }
  }

  function changeStartTime(next: string) {
    setStartTime(next)
    if (!next) {
      // A block with no start time has no end time either
      setEndTime('')
      lastStart.current = ''
      return
    }
    if (!startDate) return
    const joined = `${startDate}T${next}`
    const previous = lastStart.current
    lastStart.current = joined
    followStart(joined, previous)
  }

  // All day is saved as the whole of the day, so it needs no time of its own
  const allDay = startTime === allDayStart && endTime === allDayEnd

  function changeAllDay(next: boolean) {
    lastStart.current = ''
    if (!next) return clearTimes()
    setStartTime(allDayStart)
    setEndTime(allDayEnd)
    if (startDate && !endDate) setEndDate(startDate)
  }

  function clearTimes() {
    setStartTime('')
    setEndTime('')
    lastStart.current = ''
  }

  function recurrenceValues() {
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
        return {
          kind: 'per_period',
          times: toNumber(recurrence.times),
          period: recurrence.period,
          countsBy: recurrence.countsBy,
        }
      case 'general':
        return { kind: 'general', frequencyId: recurrence.frequencyId || (isHabit ? null : '') }
      default:
        return { kind: 'none' }
    }
  }

  // The names of the default types can't change, so this finds the Habits type reliably
  // A type that completes by itself, such as events, has no goal and no moment to ask
  const autoCompletes = lists.types.some((type) => type.id === typeId && type.auto_completes)
  const isHabit = lists.types.some(
    (type) => type.id === typeId && type.is_default && type.name === 'Habits',
  )

  // A habit is set up once and used again, so it has no one-time kind
  const reused = isHabit && !onceOnly && !repeatsWith
  const shownRecurrence =
    reused && recurrence.kind === 'none' ? { ...recurrence, kind: 'general' as const } : recurrence
  // Only blocks that land on days remind
  const onDays =
    Boolean(startDate) &&
    shownRecurrence.kind !== 'general' &&
    !(shownRecurrence.kind === 'per_period' && recurrence.period !== 'day')

  function fields() {
    return {
      title,
      typeId,
      habitDirection: isHabit ? habitDirection : '',
      priorityId,
      startDate,
      // A block with an end time ends on its start's day unless the end date says otherwise
      endDate: endDate || (endTime ? startDate : ''),
      startTime,
      endTime,
      description,
      askRating,
      ratingScaleId: ratingScaleId || null,
      icon: icon || null,
      tagIds,
      categoryIds,
      goalIds,
      recurrence: recurrenceValues(),
      repeatUntil: shownRecurrence.kind === 'none' ? '' : recurrence.until,
      completion:
        completion.kind === 'goal' && !autoCompletes
          ? { kind: 'goal', amount: toNumber(completion.amount), unit: completion.unit }
          : { kind: 'simple' },
      reminder: reminderValues(reminder),
    }
  }
  const [initial] = useState(() => (block ? blockSchema.safeParse(fields()).data : undefined))

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => {
        // Only a postponed block can have a time and no date
        if (startTime && !startDate && !(block && !block.start_date)) {
          throw new Error('Add a start date to go with the time')
        }
        return onSave(parse(blockSchema, fields()), initial)
      }}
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
      <IconPicker value={iconChoice(icon) ? (icon as IconName) : ''} onChange={setIcon} />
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
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={allDay}
          onChange={(event) => changeAllDay(event.target.checked)}
        />
        All day
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Start date" htmlFor={`${id}-start-date`}>
          <Input
            id={`${id}-start-date`}
            type="date"
            value={startDate}
            onChange={(event) => changeStartDate(event.target.value)}
          />
        </Field>
        {!allDay && (
          <Field label="Start time" htmlFor={`${id}-start-time`}>
            <Input
              id={`${id}-start-time`}
              type="time"
              value={startTime}
              onChange={(event) => changeStartTime(event.target.value)}
            />
          </Field>
        )}
        <Field label="End date" htmlFor={`${id}-end-date`}>
          <Input
            id={`${id}-end-date`}
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </Field>
        {!allDay && (
          <Field label="End time" htmlFor={`${id}-end-time`}>
            <Input
              id={`${id}-end-time`}
              type="time"
              value={endTime}
              disabled={!startTime}
              onChange={(event) => setEndTime(event.target.value)}
            />
          </Field>
        )}
      </div>
      {!allDay && (
        <div className="-mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            {!startDate && (startTime || endTime)
              ? 'No date yet, so it waits unscheduled with its times kept.'
              : 'Leave the times empty for no specific time.'}
          </span>
          {(startTime || endTime) && (
            <Button
              type="button"
              variant="link"
              size="xs"
              className="h-auto p-0"
              onClick={clearTimes}
            >
              Clear times
            </Button>
          )}
        </div>
      )}
      {onDays && (
        <ReminderFields
          timed={Boolean(startTime) && !allDay}
          draft={reminder}
          onChange={setReminder}
          defaultMinutes={settings?.reminderMinutes ?? 10}
        />
      )}
      {repeatsWith ? (
        <p className="rounded-lg border bg-muted p-3 text-sm">
          It repeats along with “{repeatsWith}”, on each of its days.
        </p>
      ) : (
        <RecurrenceFields
          habit={reused}
          asksCounting={isHabit && habitDirection === 'positive' && completion.kind === 'simple'}
          draft={shownRecurrence}
          onChange={setRecurrence}
          startDate={startDate}
          frequencies={lists.frequencies}
        />
      )}
      {!autoCompletes && <CompletionFields draft={completion} onChange={setCompletion} />}
      <RatingSettings
        canAsk={!autoCompletes}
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
      <Chips
        legend="Goals & Projects"
        items={goalChoices}
        chosen={goalIds}
        onToggle={(value) => setGoalIds(toggle(goalIds, value))}
      />
    </EditorForm>
  )
}
