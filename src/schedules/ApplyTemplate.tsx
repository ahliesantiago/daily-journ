import { useQuery } from '@tanstack/react-query'
import { LayoutTemplate } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { longDay, formatMinutes } from '@/calendar/dates'
import type { Placement } from '@/calendar/occurrences'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { blocks } from '@/data/blocks'
import { focusGroups, schedules, type ScheduleTemplate } from '@/data/schedules'
import { useSettings } from '@/data/useSettings'
import { useChange } from '@/templates/helpers'
import { BlockIcon } from '@/blocks/BlockIcon'
import { blockFrom, preview, templateStart, type Row, sameHabit } from './apply'
import { byGroup } from './groups'

const range = (row: Row) => {
  if (!row.time) return 'No fixed schedule'
  const [hours, minutes] = row.time.split(':').map(Number)
  const start = hours! * 60 + minutes!
  return `${formatMinutes(start)} – ${formatMinutes((start + row.length) % 1440)}`
}

function Choose({ onChoose }: { onChoose: (template: ScheduleTemplate) => void }) {
  const templates = useQuery({ queryKey: ['schedule_templates'], queryFn: schedules.list })
  const groups = useQuery({ queryKey: ['focus_groups'], queryFn: focusGroups.list })

  if (templates.isError) return <p role="alert">{templates.error.message}</p>
  if (!templates.data || !groups.data) return <p className="text-muted-foreground">Loading…</p>
  if (templates.data.length === 0) {
    return (
      <p className="text-muted-foreground">
        No schedules yet.{' '}
        <Link to="/templates/schedule-templates" className="text-primary underline">
          Make one under Templates
        </Link>
        .
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {byGroup(templates.data, groups.data).map((group) => (
        <section key={group.name} aria-label={group.name}>
          <h3 className="mb-1.5 text-sm font-medium text-muted-foreground">{group.name}</h3>
          <ul className="flex flex-col gap-1.5">
            {group.templates.map((template) => (
              <li key={template.id}>
                <button
                  type="button"
                  disabled={template.entries.length === 0}
                  onClick={() => onChoose(template)}
                  className="w-full rounded-md border bg-card px-3 py-2 text-left hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
                >
                  <span className="block font-medium">{template.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {template.entries.length === 1
                      ? '1 entry'
                      : `${template.entries.length} entries`}
                    {template.description && ` · ${template.description}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Preview({
  template,
  day,
  onDay,
  lists,
  defaultDuration,
  onBack,
  onDone,
}: {
  template: ScheduleTemplate
  day: string
  onDay: Placement[]
  lists: TemplateLists
  defaultDuration: number
  onBack: () => void
  onDone: () => void
}) {
  const id = useId()
  const base = templateStart(template.entries)
  const [startAt, setStartAt] = useState(base ?? '')
  /** What the user ticked or unticked. Others follow whether they are on the day already */
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const defaultCategory = useSettings().data?.defaultCategoryId ?? null

  const ids = template.entries.flatMap((entry) => (entry.block_id ? [entry.block_id] : []))
  const linked = useQuery({
    queryKey: ['blocks', 'linked', day, ...ids],
    queryFn: () => blocks.listByIds(ids, day),
  })
  const apply = useChange('blocks', async (rows: Row[]) => {
    for (const row of rows) {
      if (row.entry.block_id) {
        await blocks.addInstance(
          row.entry.block_id,
          row.date,
          row.time,
          row.time ? row.length : null,
        )
      } else {
        const made = blockFrom(row, lists, defaultCategory)
        const habit = made.habitDirection
          ? sameHabit(row, await blocks.listByType(made.typeId, row.date))
          : undefined
        if (habit) {
          await blocks.addInstance(habit.id, row.date, row.time, row.time ? row.length : null)
        } else await blocks.create(made)
      }
    }
  })

  if (linked.isError) return <p role="alert">{linked.error.message}</p>
  if (!linked.data) return <p className="text-muted-foreground">Loading…</p>

  const rows = preview({
    entries: template.entries,
    day,
    startAt: startAt || null,
    linked: linked.data,
    onDay,
    defaultDuration,
  })
  const ticked = (row: Row) => choices[row.entry.id] ?? !row.already
  const chosen = rows.filter(ticked)

  async function submit() {
    setError('')
    setPending(true)
    try {
      await apply(chosen)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {template.name}, on {longDay(day)}
      </p>
      {base && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-medium">
            Start at
          </label>
          <Input
            id={id}
            type="time"
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
            className="w-auto self-start"
          />
        </div>
      )}
      <ul aria-label="Entries to add" className="flex flex-col gap-1.5">
        {rows.map((row) => (
          <li key={row.entry.id} className="rounded-md border bg-card px-3 py-2">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={ticked(row)}
                onChange={(event) =>
                  setChoices({ ...choices, [row.entry.id]: event.target.checked })
                }
                className="mt-1 size-4 shrink-0"
              />
              <span className="min-w-0">
                <span className="block font-medium">
                  <BlockIcon name={row.icon} />
                  {row.title}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {range(row)}
                  {row.date !== day && `, on ${longDay(row.date)}`}
                </span>
                {row.already && (
                  <span className="block text-sm text-destructive">Already on this day</span>
                )}
                {row.overlaps.length > 0 && (
                  <span className="block text-sm text-destructive">
                    Overlaps {row.overlaps.join(', ')}
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button disabled={pending || chosen.length === 0} onClick={submit}>
          Add {chosen.length === 1 ? '1 block' : `${chosen.length} blocks`}
        </Button>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
      </div>
    </div>
  )
}

/** A button that puts a schedule template on a day, after showing what it would add */
export function ApplyTemplate({
  day,
  onDay,
  lists,
  defaultDuration,
}: {
  day: string
  onDay: Placement[]
  lists: TemplateLists | undefined
  defaultDuration: number
}) {
  const [open, setOpen] = useState(false)
  const [template, setTemplate] = useState<ScheduleTemplate | null>(null)

  function close() {
    setOpen(false)
    setTemplate(null)
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        // Only the icon until the window is wide, to keep the day's controls on one row
        className="max-2xl:size-8 max-2xl:px-0"
        title="Apply template"
        disabled={!lists}
        onClick={() => setOpen(true)}
      >
        <LayoutTemplate aria-hidden />
        <span className="max-2xl:sr-only">Apply template</span>
      </Button>
      <Dialog open={open} onOpenChange={(next) => !next && close()}>
        {open && lists && (
          <DialogContent
            title="Apply a schedule"
            description="Choose a schedule, then what of it to add to the day"
          >
            {template ? (
              <Preview
                template={template}
                day={day}
                onDay={onDay}
                lists={lists}
                defaultDuration={defaultDuration}
                onBack={() => setTemplate(null)}
                onDone={close}
              />
            ) : (
              <Choose onChoose={setTemplate} />
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}
