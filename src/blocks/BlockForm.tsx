import { useId, useState, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { EditorForm, Field } from '@/templates/fields'
import { parse } from '@/templates/helpers'
import { blockSchema, type BlockInput } from './schemas'
import type { TemplateLists } from './useTemplateLists'

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

/** Postgres returns times as HH:MM:SS. The form works with HH:MM */
const toFormTime = (value: string | null) => value?.slice(0, 5) ?? ''

/** Toggles a value in a list */
const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

function Chips({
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
  lists,
  submitLabel,
  onSave,
  onCancel,
}: {
  block?: Block
  lists: TemplateLists
  submitLabel: string
  onSave: (values: BlockInput) => Promise<void>
  onCancel?: () => void
}) {
  const id = useId()
  const noPriority = lists.priorities.find((priority) => priority.is_none)

  const [title, setTitle] = useState(block?.title ?? '')
  const [typeId, setTypeId] = useState(block?.type_id ?? lists.types[0]?.id ?? '')
  const [habitDirection, setHabitDirection] = useState(block?.habit_direction ?? 'positive')
  const [priorityId, setPriorityId] = useState(block?.priority_id ?? noPriority?.id ?? '')
  const [startDate, setStartDate] = useState(block?.start_date ?? '')
  const [endDate, setEndDate] = useState(block?.end_date ?? '')
  const [startTime, setStartTime] = useState(toFormTime(block?.start_time ?? null))
  const [endTime, setEndTime] = useState(toFormTime(block?.end_time ?? null))
  const [description, setDescription] = useState(block?.description ?? '')
  const [tagIds, setTagIds] = useState(block?.tag_ids ?? [])
  const [categoryIds, setCategoryIds] = useState(block?.category_ids ?? [])

  // The names of the default types can't change, so this finds the Habits type reliably
  const isHabit = lists.types.some(
    (type) => type.id === typeId && type.is_default && type.name === 'Habits',
  )

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() =>
        onSave(
          parse(blockSchema, {
            title,
            typeId,
            habitDirection: isHabit ? habitDirection : '',
            priorityId,
            startDate,
            endDate,
            startTime,
            endTime,
            description,
            tagIds,
            categoryIds,
          }),
        )
      }
    >
      <Field label="Title" htmlFor={`${id}-title`}>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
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
      <Row>
        <Field label="Start date" htmlFor={`${id}-start-date`}>
          <Input
            id={`${id}-start-date`}
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </Field>
        <Field label="End date" htmlFor={`${id}-end-date`}>
          <Input
            id={`${id}-end-date`}
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </Field>
        <Field label="Start time" htmlFor={`${id}-start-time`}>
          <Input
            id={`${id}-start-time`}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
        </Field>
        <Field label="End time" htmlFor={`${id}-end-time`}>
          <Input
            id={`${id}-end-time`}
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
          />
        </Field>
      </Row>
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
