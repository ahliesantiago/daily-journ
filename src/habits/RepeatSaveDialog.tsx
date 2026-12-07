import { useId, useState } from 'react'
import { longDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { RepeatQuestion } from './useRepeatSave'

type Reach = Extract<RepeatQuestion, { kind: 'reach' }>
type Start = Extract<RepeatQuestion, { kind: 'start' }>

function ReachChoices({ title, today, allowAll, habit, answer }: Reach) {
  const id = useId()
  const [from, setFrom] = useState(today)

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {habit ? `“${title}” has a history.` : `“${title}” repeats.`} Save the changes to which?
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          From
        </label>
        <Input id={id} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        <p className="text-xs text-muted-foreground">
          Weekly and monthly goals change from the start of that week or month.
        </p>
      </div>
      <Button disabled={!from} onClick={() => answer(from)}>
        From this date onward
      </Button>
      {allowAll ? (
        <Button onClick={() => answer(null)}>{habit ? 'All, past days too' : 'All'}</Button>
      ) : (
        <p className="text-sm text-muted-foreground">
          Time, schedule and goal changes can’t rewrite past days.
        </p>
      )}
      <Button variant="outline" onClick={() => answer(undefined)}>
        Cancel
      </Button>
    </div>
  )
}

function StartChoices({ title, start, count, answer }: Start) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        “{title}” will start on {longDay(start)}. It has {count} saved{' '}
        {count === 1 ? 'day or amount' : 'days and amounts'} from before then.
      </p>
      <Button onClick={() => answer('keep')}>Keep them as history</Button>
      <Button variant="outline" onClick={() => answer('remove')}>
        Delete them
      </Button>
      <Button variant="ghost" onClick={() => answer(undefined)}>
        Cancel
      </Button>
    </div>
  )
}

export function RepeatSaveDialog({ question }: { question: RepeatQuestion | null }) {
  if (!question) return null
  const habit = question.kind === 'reach' && question.habit
  return (
    <Dialog open onOpenChange={(open) => !open && question.answer(undefined)}>
      <DialogContent
        title={
          question.kind === 'start'
            ? 'Move the start'
            : habit
              ? 'Change habit'
              : 'Change repeating block'
        }
        description={`Choose how ${question.title} changes`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        {question.kind === 'start' ? (
          <StartChoices {...question} />
        ) : (
          <ReachChoices {...question} />
        )}
      </DialogContent>
    </Dialog>
  )
}
