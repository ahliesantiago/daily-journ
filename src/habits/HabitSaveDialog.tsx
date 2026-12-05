import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { useHabitSave } from './useHabitSave'

type Question = NonNullable<ReturnType<typeof useHabitSave>['question']>

function Choices({ title, today, allowAll, answer }: Question) {
  const id = useId()
  const [from, setFrom] = useState(today)

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        “{title}” has a history. Save the changes to which?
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
        <Button onClick={() => answer(null)}>All, past days too</Button>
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

export function HabitSaveDialog({ question }: { question: Question | null }) {
  if (!question) return null
  return (
    <Dialog open onOpenChange={(open) => !open && question.answer(undefined)}>
      <DialogContent
        title="Change habit"
        description={`Choose from when ${question.title} changes`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        <Choices {...question} />
      </DialogContent>
    </Dialog>
  )
}
