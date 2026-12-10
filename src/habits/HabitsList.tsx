import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { childrenOf } from '@/blocks/family'
import { describeRecurrence } from '@/blocks/recurrence'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { BlockDialog, type BlockDialogState } from '@/calendar/BlockDialog'
import { CompleteButton } from '@/calendar/CompleteButton'
import { CompleteDialog } from '@/calendar/CompleteDialog'
import { addDays, formatMinutes, longDay, toDay } from '@/calendar/dates'
import type { Placement } from '@/calendar/occurrences'
import { useCompletion } from '@/calendar/useCompletion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { AmountDialog } from './AmountDialog'
import { Counter } from './Counter'
import { dailyGoal, describeAmount, dueOn, habitTypeOf, standing } from './habit'
import { useProgress } from './useProgress'
import { useRecording } from './useRecording'
import { BlockIcon } from '@/blocks/BlockIcon'

/**
 * The habits of a day, with their counts and sub-habits. It keeps to itself, so the
 * Habits page and the Journal can both show it
 */
export function HabitsList({
  lists,
  day: shared,
}: {
  lists: TemplateLists
  /** The day to show, when the page around it chooses one. Otherwise it has its own controls */
  day?: string
}) {
  const today = toDay(new Date())
  const [own, setDay] = useState(today)
  const day = shared ?? own
  const settings = useSettings().data ?? defaultSettings
  const habitType = habitTypeOf(lists.types)
  const habits = useQuery({
    queryKey: ['blocks', 'habits', day],
    queryFn: () => blocks.listByType(habitType!, day),
    enabled: habitType !== undefined,
  })
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  const progress = useProgress(day, day, settings.weekStartsOn)
  const completion = useCompletion(settings.defaultDurationMinutes)
  const record = useRecording()
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [error, setError] = useState('')

  const due = (habits.data ?? []).filter((block) => dueOn(block, day, progress.data ?? []))
  const stand = (block: Block) =>
    standing(block, day, progress.data ?? [], habitType, settings.weekStartsOn)
  /** Habits with a time come first, in the order of their times, then the others as before */
  const startOf = (block: Block) =>
    Math.min(
      ...stand(block)
        .placements.filter((item) => item.kind === 'timed')
        .map((item) => item.startMinutes),
      Infinity,
    )
  const byTime = (a: Block, b: Block) =>
    startOf(a) === startOf(b) ? 0 : startOf(a) < startOf(b) ? -1 : 1
  // A habit inside another listed habit is shown under it
  const roots = due
    .filter((block) => !due.some((other) => other.id === block.parent_id))
    .sort(byTime)

  async function toggle(block: Block) {
    const { records, ticked, placements } = stand(block)
    setError('')
    try {
      if (records) return await record(block, day, !ticked)
      // Without a placement, the block itself holds the status
      if (placements.length === 0) return await completion.toggle(block, undefined, day, ticked)
      // The row has its own count, so its check mark only marks the day
      const mark = (placement: Placement) =>
        completion.toggle(block, placement, day, ticked, { counts: false })
      if (ticked) {
        // Done on the day is any instance done, so taking it back takes back them all
        for (const item of placements.filter((other) => other.status === 'completed')) {
          await mark(item)
        }
        return
      }
      // A daily goal is marked on its standing place, or on every instance without one
      const standingPlace = placements.filter((item) => item.everyDay)
      const marks = dailyGoal(stand(block).tracking)
        ? standingPlace.length > 0
          ? standingPlace
          : placements
        : [placements.find((item) => !item.status) ?? placements[0]!]
      for (const item of marks.filter((other) => other.status !== 'completed')) await mark(item)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  function row(block: Block) {
    const { tracking, amount, records, ticked, placements, times: doneTimes } = stand(block)
    // The day may have details of its own
    const shown = placements[0]?.block ?? block
    const subHabits = childrenOf(due, block.id).sort(byTime)
    const parent = directory.data?.find((entry) => entry.id === block.parent_id)
    const nested = due.some((other) => other.id === block.parent_id)
    // Habits to kick are counted, not completed. Counts over a week or month complete themselves
    const checkable =
      records ||
      (!tracking?.negative &&
        !(tracking && tracking.period !== 'day') &&
        !(block.recurrence_kind === 'per_period' && placements.length === 0))
    // When it is planned on this day, as set on the calendar or in its own details
    const times = placements
      .filter((item) => item.kind === 'timed')
      .map((item) =>
        item.hasEnd
          ? `${formatMinutes(item.startMinutes)} – ${formatMinutes(item.endMinutes)}`
          : formatMinutes(item.startMinutes),
      )
    const details = [
      times.length > 0 ? times.join(', ') : null,
      tracking?.negative ? 'To kick' : null,
      describeRecurrence(block, lists.frequencies),
      parent && !nested && `in ${parent.title}`,
      subHabits.length > 0 &&
        `${subHabits.filter((child) => stand(child).done).length}/${subHabits.length} sub-habits, ${block.parent_rule === 'any' ? 'any one' : 'all'} needed`,
    ].filter(Boolean)

    return (
      <li key={block.id} className="rounded-xl border bg-card p-3">
        <div className="flex items-start gap-3">
          {checkable ? (
            <CompleteButton
              title={shown.title}
              done={ticked}
              onToggle={() => void toggle(block)}
              className="mt-0.5 size-6"
            />
          ) : (
            <span aria-hidden className="size-6 shrink-0" />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setDialog({ mode: 'edit', block: shown, placement: placements[0] })}
              className={cn(
                'self-start rounded text-left font-medium focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                ticked && checkable && 'text-muted-foreground line-through',
              )}
            >
              <BlockIcon name={shown.icon} />
              {shown.title}
            </button>
            {/* Done more than once on the day, though once is enough */}
            {doneTimes > 1 && !dailyGoal(tracking) && (
              <p className="text-sm">
                <span className="sr-only">Times done on the day: </span>
                {doneTimes}/1
              </p>
            )}
            {details.length > 0 && (
              <p className="text-sm text-muted-foreground">{details.join(' · ')}</p>
            )}
            {tracking && records && <p className="text-sm">{describeAmount(amount, tracking)}</p>}
            {tracking && !records && (
              <Counter
                block={shown}
                day={day}
                tracking={tracking}
                amount={amount}
                habitType={habitType}
              />
            )}
          </div>
        </div>
        {subHabits.length > 0 && (
          <ul aria-label={`Sub-habits of ${block.title}`} className="mt-2 ml-6 flex flex-col gap-2">
            {subHabits.map(row)}
          </ul>
        )}
      </li>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {!shared && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous day"
              onClick={() => setDay(addDays(day, -1))}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next day"
              onClick={() => setDay(addDays(day, 1))}
            >
              <ChevronRight aria-hidden />
            </Button>
            <Button variant="outline" disabled={day === today} onClick={() => setDay(today)}>
              Today
            </Button>
            <Input
              type="date"
              aria-label="Habits on"
              value={day}
              onChange={(event) => event.target.value && setDay(event.target.value)}
              className="w-auto min-w-0"
            />
          </div>
          <h2 className="text-lg font-medium">{longDay(day)}</h2>
        </>
      )}
      {(error || completion.error) && (
        <p role="alert" className="text-sm text-destructive">
          {error || completion.error}
        </p>
      )}
      {habits.isError && <p role="alert">{habits.error.message}</p>}
      {habits.isPending && <p className="text-muted-foreground">Loading…</p>}
      {habits.isSuccess &&
        (roots.length === 0 ? (
          <p className="text-muted-foreground">No habits on this day.</p>
        ) : (
          <ul aria-label="Habits" className="flex flex-col gap-2">
            {roots.map(row)}
          </ul>
        ))}
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        day={day}
        onChange={setDialog}
      />
      <CompleteDialog {...completion.dialog} />
      <AmountDialog {...completion.amount} />
    </div>
  )
}
