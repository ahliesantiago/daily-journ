import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { ChecklistItem } from '@/data/goals'
import { cn } from '@/lib/utils'
import { checklistCount } from './goal'
import type { useGoals } from './useGoals'

/** An item's own steps, ticked off as they are done. They never go on the calendar */
export function Checklist({
  goalId,
  steps,
  actions,
}: {
  goalId: string
  steps: ChecklistItem[]
  actions: Pick<ReturnType<typeof useGoals>, 'addStep' | 'updateStep' | 'removeStep'>
}) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')

  async function attempt(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  function add(event: FormEvent) {
    event.preventDefault()
    const title = typed.trim()
    if (!title) return
    const last = Math.max(-1, ...steps.map((step) => step.position))
    void attempt(async () => {
      await actions.addStep(goalId, title, last + 1)
      setTyped('')
    })
  }

  /** Moves a step up or down, numbering the list again where it changed */
  function move(index: number, by: -1 | 1) {
    const order = [...steps]
    const [step] = order.splice(index, 1)
    order.splice(index + by, 0, step!)
    void attempt(async () => {
      for (const [position, item] of order.entries()) {
        if (item.position !== position) await actions.updateStep(item.id, { position })
      }
    })
  }

  const count = checklistCount(steps)
  return (
    <section aria-labelledby={`${goalId}-checklist`} className="flex flex-col gap-2">
      <h2 id={`${goalId}-checklist`} className="text-base font-medium">
        Checklist {count && <span className="text-sm text-muted-foreground">({count})</span>}
      </h2>
      {steps.length > 0 && (
        <ul aria-label="Checklist" className="flex flex-col gap-1">
          {steps.map((step, index) => (
            <li key={step.id} className="flex items-center gap-2 rounded-md border bg-card px-2">
              <input
                type="checkbox"
                aria-label={`Done: ${step.title}`}
                checked={step.done}
                onChange={(event) =>
                  void attempt(() => actions.updateStep(step.id, { done: event.target.checked }))
                }
                className="size-4 shrink-0"
              />
              <StepTitle
                step={step}
                onRename={(title) => attempt(() => actions.updateStep(step.id, { title }))}
              />
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Move “${step.title}” up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Move “${step.title}” down`}
                disabled={index === steps.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete “${step.title}”`}
                onClick={() => void attempt(() => actions.removeStep(step.id))}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex items-center gap-2">
        <Input
          aria-label="New step"
          placeholder="Add a step"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="h-8"
        />
        <Button type="submit" variant="outline" size="sm" disabled={!typed.trim()}>
          <Plus aria-hidden />
          Add
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}

/** A step's name, changed in place. It saves on leaving the field or pressing Enter */
function StepTitle({
  step,
  onRename,
}: {
  step: ChecklistItem
  onRename: (title: string) => Promise<void>
}) {
  const [typed, setTyped] = useState(step.title)
  const save = () => {
    const title = typed.trim()
    if (!title) setTyped(step.title)
    else if (title !== step.title) void onRename(title)
  }
  return (
    <input
      aria-label={`Step: ${step.title}`}
      value={typed}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      className={cn(
        'h-9 min-w-0 flex-1 rounded bg-transparent text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        step.done && 'text-muted-foreground line-through',
      )}
    />
  )
}
