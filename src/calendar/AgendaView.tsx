import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { CompleteDialog } from './CompleteDialog'
import { daysFrom, longDay, toDay } from './dates'
import { DayList } from './DayList'
import type { Placement } from './occurrences'
import { useCompletion } from './useCompletion'
import { useRange } from './useRange'

/** How many days are listed at first, and added each time */
const span = 30

// The types left out of the agenda, on this device
const storageKey = 'agenda-hidden-types'

function readHidden(): string[] {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '[]') as string[]
  } catch {
    return []
  }
}

function writeHidden(types: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(types))
  } catch {
    // Storage can be unavailable, so the choice lasts until the page is closed
  }
}

/** Every dated block from a day on, listed by date */
export function AgendaView({
  day,
  onDayChange,
  lists,
}: {
  day: string
  onDayChange: (day: string) => void
  lists: TemplateLists | undefined
}) {
  const [length, setLength] = useState(span)
  const [showHidden, setShowHidden] = useState(false)
  const [leftOut, setLeftOut] = useState(readHidden)
  const [dialog, setDialog] = useState<{ state: BlockDialogState; day: string } | null>(null)
  const range = useRange(daysFrom(day, length), lists, showHidden)
  const completion = useCompletion(range.settings.defaultDurationMinutes)
  const today = toDay(new Date())

  function toggleType(id: string) {
    const next = leftOut.includes(id) ? leftOut.filter((item) => item !== id) : [...leftOut, id]
    writeHidden(next)
    setLeftOut(next)
  }

  const days = [...range.byDay]
    .map(([date, items]) => ({
      date,
      items: items.filter((item) => !leftOut.includes(item.block.type_id)),
    }))
    .filter(({ items }) => items.length > 0)

  const open = (date: string) => (placement: Placement) =>
    setDialog({ day: date, state: { mode: 'edit', block: placement.block, placement } })

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm font-medium">
          From
          <Input
            type="date"
            aria-label="Agenda from"
            value={day}
            onChange={(event) => event.target.value && onDayChange(event.target.value)}
            className="w-auto min-w-0"
          />
        </label>
        <Button variant="outline" disabled={day === today} onClick={() => onDayChange(today)}>
          Today
        </Button>
        <Button
          className="ml-auto"
          disabled={!lists}
          onClick={() => setDialog({ day, state: { mode: 'new', startAt: `${day}T09:00` } })}
        >
          <Plus aria-hidden />
          New block
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Types shown" className="flex flex-wrap gap-2">
          {lists?.types.map((type) => {
            const on = !leftOut.includes(type.id)
            return (
              <Button
                key={type.id}
                size="sm"
                variant={on ? 'secondary' : 'outline'}
                aria-pressed={on}
                className={cn(!on && 'text-muted-foreground line-through')}
                onClick={() => toggleType(type.id)}
              >
                {type.name}
              </Button>
            )
          })}
        </div>
        {(range.hiddenCount > 0 || showHidden) && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            Show hidden blocks ({range.hiddenCount})
          </label>
        )}
      </div>
      {completion.error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {completion.error}
        </p>
      )}
      <div className="flex max-w-2xl flex-col gap-5">
        {range.query.isPending && <p className="text-muted-foreground">Loading…</p>}
        {range.query.isError && <p role="alert">{range.query.error.message}</p>}
        {range.query.isSuccess && days.length === 0 && (
          <p className="text-muted-foreground">Nothing in these {length} days.</p>
        )}
        {days.map(({ date, items }) => (
          <section key={date} aria-label={longDay(date)}>
            <h2 className="mb-2 text-sm font-semibold">
              {longDay(date)}
              {date === today && <span className="ml-2 text-primary">Today</span>}
            </h2>
            <DayList
              label={`Blocks on ${longDay(date)}`}
              items={items}
              lists={lists}
              look={range.look}
              parentName={range.parentName}
              onOpen={open(date)}
              onToggle={(item) =>
                void completion.toggle(item.block, item, date, item.status === 'completed')
              }
            />
          </section>
        ))}
        {range.query.isSuccess && (
          <Button variant="outline" className="self-start" onClick={() => setLength(length + span)}>
            Show more
          </Button>
        )}
      </div>
      <BlockDialog
        state={dialog?.state ?? null}
        lists={lists}
        defaultDuration={range.settings.defaultDurationMinutes}
        day={dialog?.day ?? day}
        onChange={(state) => setDialog(state && { state, day: dialog?.day ?? day })}
      />
      <CompleteDialog {...completion.dialog} />
    </>
  )
}
