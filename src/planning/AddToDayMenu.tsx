import { CalendarPlus } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { toDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { Block } from '@/data/blocks'
import { AlreadyThereDialog } from './AlreadyThereDialog'
import { canAddTo } from './plan'
import { useAddToDay } from './useAddToDay'

/** Without a time, a habit takes its usual one, and other blocks go on the day without one */
const target = (day: string, time: string) =>
  time ? { day, time } : { day, time: null, usual: true }

/** The form for putting a block on a day other than today */
function OtherDay({
  block,
  onAdd,
  onClose,
  error,
}: {
  block: Block
  onAdd: (day: string, time: string) => Promise<boolean | 'asked'>
  onClose: () => void
  error: string
}) {
  const [day, setDay] = useState(toDay(new Date()))
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState(false)
  const id = useId()
  const allowed = Boolean(day) && canAddTo(block, day)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Add to a day"
        description={`Choose a day for “${block.title}”`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (!allowed) return
            setBusy(true)
            void onAdd(day, time).then((done) => {
              setBusy(false)
              if (done) onClose()
            })
          }}
        >
          <p className="text-sm text-muted-foreground">“{block.title}”</p>
          <label htmlFor={`${id}-day`} className="text-sm font-medium">
            Date
          </label>
          <Input
            id={`${id}-day`}
            type="date"
            value={day}
            onChange={(event) => setDay(event.target.value)}
          />
          <label htmlFor={`${id}-time`} className="text-sm font-medium">
            Time <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Input
            id={`${id}-time`}
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            {block.habit_direction
              ? 'Leave it empty for the habit’s usual time.'
              : 'Leave it empty to put it on the day without a time.'}
          </p>
          {day && !allowed && (
            <p role="alert" className="text-sm text-destructive">
              It stops repeating before that day.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={!allowed || busy}>
              Add
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * A button on a block in a list that puts it on a day: today in one tap, or another day and
 * time. A repeating block or habit gets another instance; a one-time block gets the date
 */
export function AddToDayMenu({ block }: { block: Block }) {
  const addToDay = useAddToDay()
  const [open, setOpen] = useState(false)
  const [other, setOther] = useState(false)
  const [added, setAdded] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  const today = toDay(new Date())

  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !menu.current?.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!canAddTo(block, today)) return null

  async function addToday() {
    // A repeat already on the day is asked about first, so it isn't added yet
    const result = await addToDay.add(block, target(today, ''))
    setAdded(result === true)
    if (result === 'asked') setOpen(false)
  }

  return (
    <div ref={menu} className="relative">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Add ${block.title} to a day`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setAdded(false)
          setOpen(!open)
        }}
      >
        <CalendarPlus aria-hidden />
      </Button>
      {open && (
        <div
          id={id}
          role="menu"
          aria-label={`Add ${block.title} to a day`}
          className="absolute top-full right-0 z-20 mt-1 flex w-44 flex-col rounded-md border bg-popover p-1 text-sm shadow-md"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => void addToday()}
            className="rounded px-2 py-1.5 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
          >
            Add to today
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              setOther(true)
            }}
            className="rounded px-2 py-1.5 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
          >
            Other day…
          </button>
          {added && (
            <p role="status" className="px-2 py-1 text-xs text-muted-foreground">
              Added to today.
            </p>
          )}
          {addToDay.error && !other && (
            <p role="alert" className="px-2 py-1 text-xs text-destructive">
              {addToDay.error}
            </p>
          )}
        </div>
      )}
      {other && (
        <OtherDay
          block={block}
          error={addToDay.error}
          onAdd={(day, time) => addToDay.add(block, target(day, time))}
          onClose={() => setOther(false)}
        />
      )}
      <AlreadyThereDialog {...addToDay.dialog} />
    </div>
  )
}
