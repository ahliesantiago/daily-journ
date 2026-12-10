import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Chips } from '@/blocks/BlockForm'
import { TitleInput } from '@/blocks/TitleInput'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Input } from '@/components/ui/input'
import { blocks } from '@/data/blocks'
import type { Entry, EntryValues } from '@/data/schedules'
import { EditorForm, Field } from '@/templates/fields'
import { parse } from '@/templates/helpers'
import { IconPicker } from '@/templates/IconPicker'
import { iconChoice, type IconName } from '@/templates/icons'
import { existingEntrySchema, newEntrySchema } from './schemas'

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

/** The form for adding or changing an entry of a schedule */
export function EntryForm({
  entry,
  lists,
  submitLabel,
  onSave,
  onCancel,
}: {
  entry?: Entry
  lists: TemplateLists
  submitLabel: string
  onSave: (values: EntryValues) => Promise<void>
  onCancel?: () => void
}) {
  const id = useId()
  const [existing, setExisting] = useState(Boolean(entry?.block_id))
  const [blockId, setBlockId] = useState(entry?.block_id ?? '')
  const [title, setTitle] = useState(entry?.title ?? '')
  const [typeId, setTypeId] = useState(entry?.type_id ?? lists.types[0]?.id ?? '')
  const [priorityId, setPriorityId] = useState(entry?.priority_id ?? '')
  const [description, setDescription] = useState(entry?.description ?? '')
  const [tagIds, setTagIds] = useState(entry?.tag_ids ?? [])
  const [categoryIds, setCategoryIds] = useState(entry?.category_ids ?? [])
  // A name this version doesn't know is kept until another is chosen
  const [icon, setIcon] = useState(entry?.icon ?? '')
  const [startTime, setStartTime] = useState(entry?.start_time?.slice(0, 5) ?? '')
  const [duration, setDuration] = useState(String(entry?.duration_minutes ?? ''))

  const habits = lists.types.find((type) => type.is_default && type.name === 'Habits')?.id
  const plannable = useQuery({
    queryKey: ['blocks', 'plannable', habits],
    queryFn: () => blocks.listPlannable(habits),
    enabled: existing,
  })
  const repeating = (plannable.data ?? []).filter(
    (block) => block.recurrence_kind !== 'none' && !block.replaced_by,
  )

  const timing = { start_time: startTime, duration_minutes: duration }
  function values(): EntryValues {
    if (existing) return parse(existingEntrySchema, { block_id: blockId, ...timing })
    return parse(newEntrySchema, {
      title,
      type_id: typeId,
      priority_id: priorityId,
      description,
      tag_ids: tagIds,
      category_ids: categoryIds,
      icon,
      ...timing,
    })
  }

  return (
    <EditorForm submitLabel={submitLabel} onCancel={onCancel} onSubmit={() => onSave(values())}>
      {!entry && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Entry</legend>
          {(
            [
              [false, 'A new block', 'Creates a block each time it is applied'],
              [true, 'A repeating block of mine', 'Adds to that block, and counts towards it'],
            ] as const
          ).map(([value, label, hint]) => (
            <label key={label} className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name={`${id}-kind`}
                checked={existing === value}
                onChange={() => setExisting(value)}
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
      {existing ? (
        <Field label="Block" htmlFor={`${id}-block`}>
          <select
            id={`${id}-block`}
            value={blockId}
            onChange={(event) => setBlockId(event.target.value)}
            className={selectClass}
          >
            <option value="">Choose a repeating block…</option>
            {repeating.map((block) => (
              <option key={block.id} value={block.id}>
                {block.title}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <>
          <Field label="Title" htmlFor={`${id}-title`}>
            <TitleInput id={`${id}-title`} value={title} onChange={setTitle} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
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
                <option value="">No priority</option>
                {lists.priorities
                  .filter((priority) => !priority.is_none)
                  .map((priority) => (
                    <option key={priority.id} value={priority.id}>
                      {priority.name}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
          <IconPicker value={iconChoice(icon) ? (icon as IconName) : ''} onChange={setIcon} />
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <Field label="Start time (optional)" htmlFor={`${id}-start`}>
          <Input
            id={`${id}-start`}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
        </Field>
        <Field label="Length in minutes (optional)" htmlFor={`${id}-length`}>
          <Input
            id={`${id}-length`}
            type="number"
            inputMode="numeric"
            min={5}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
        </Field>
      </div>
      {!existing && (
        <>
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
          <Field label="Notes" htmlFor={`${id}-notes`}>
            <textarea
              id={`${id}-notes`}
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
            />
          </Field>
        </>
      )}
    </EditorForm>
  )
}
