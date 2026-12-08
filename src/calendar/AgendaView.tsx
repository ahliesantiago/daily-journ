import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { AmountDialog } from '@/habits/AmountDialog'
import { CompleteDialog } from './CompleteDialog'
import { daysFrom, longDay, toDay } from './dates'
import { DayList } from './DayList'
import type { Placement } from './occurrences'
import type { Scope } from './changes'
import { SelectionBar } from './SelectionBar'
import { useCompletion } from './useCompletion'
import { useRange } from './useRange'
import { useSelecting } from './useSelecting'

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
  switcher,
}: {
  /** The buttons that change the view, shown with the controls */
  switcher?: ReactNode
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
  const selecting = useSelecting(undefined, day)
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
      {selecting.active && (
        <SelectionBar
          count={selecting.count}
          repeats={selecting.repeats}
          canFuture={selecting.canFuture}
          error={selecting.error}
          onCancel={selecting.clear}
          onArchive={() => void selecting.archive()}
          onDelete={(scope: Scope) => void selecting.remove(scope)}
        />
      )}
      <div
        className={cn(
          'mb-2 flex flex-wrap items-center gap-1.5 md:mb-3 md:gap-2',
          selecting.active && 'hidden',
        )}
      >
        {switcher}
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium md:flex-none">
          <span className="max-md:sr-only">From</span>
          <Input
            type="date"
            aria-label="Agenda from"
            value={day}
            onChange={(event) => event.target.value && onDayChange(event.target.value)}
            className="h-8 w-auto min-w-0 flex-1 px-2 md:flex-none md:px-3"
          />
        </label>
        <Button
          variant="outline"
          size="sm"
          disabled={day === today}
          onClick={() => onDayChange(today)}
        >
          Today
        </Button>
        <div className="flex flex-wrap items-center gap-2 max-md:order-last max-md:basis-full">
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
        <Button
          size="sm"
          className="ml-auto shrink-0 max-md:size-8 max-md:px-0"
          disabled={!lists}
          onClick={() => setDialog({ day, state: { mode: 'new', startAt: `${day}T09:00` } })}
        >
          <Plus aria-hidden />
          <span className="max-md:sr-only">New block</span>
        </Button>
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
              selection={{
                active: selecting.active,
                picked: (item) => selecting.picked(item, date),
                toggle: (item) => selecting.toggle(item, date),
                begin: (item) => selecting.begin(item, date),
              }}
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
      <AmountDialog {...completion.amount} />
    </>
  )
}
