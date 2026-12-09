import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import type { Goal, GoalStatus } from '@/data/goals'
import { cn } from '@/lib/utils'
import { Page } from '@/pages/Page'
import { goals as goalsPage } from '@/pages/pages'
import { checklistCount, checklistOf, dueLabel, overdue, subItemsOf } from './goal'
import { GoalForm, type GoalFormState } from './GoalForm'
import { useGoals } from './useGoals'

const statuses: { value: GoalStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'done', label: 'Done' },
  { value: 'archived', label: 'Archived' },
]

const statusNames: Record<GoalStatus, string> = {
  active: 'Active',
  done: 'Done',
  archived: 'Archived',
}

/** Goals & Projects: the items blocks work toward, with their sub-items inside them */
export function GoalsPage() {
  const data = useGoals()
  const [status, setStatus] = useState<GoalStatus>('active')
  const [form, setForm] = useState<GoalFormState | null>(null)
  const today = toDay(new Date())

  const roots = data.goals.filter((goal) => goal.parent_id === null)
  const shown = roots.filter((goal) => goal.status === status)

  /** Its target date and checklist, in short */
  function summary(goal: Goal) {
    const count = checklistCount(checklistOf(data.checklist, goal.id))
    return (
      <>
        {goal.target_date && (
          <span className={cn(overdue(goal, today) && 'font-medium text-destructive')}>
            {goal.status === 'active' ? dueLabel(goal.target_date, today) : goal.target_date}
          </span>
        )}
        {count && <span>Checklist {count}</span>}
      </>
    )
  }

  return (
    <Page page={goalsPage}>
      <div className="flex max-w-2xl flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Show" className="flex gap-2">
            {statuses.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant={status === value ? 'default' : 'outline'}
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {label} ({roots.filter((goal) => goal.status === value).length})
              </Button>
            ))}
          </div>
          <Button size="sm" onClick={() => setForm({ mode: 'new', parentId: null })}>
            <Plus aria-hidden />
            New item
          </Button>
        </div>
        {data.list.isError && <p role="alert">{data.list.error.message}</p>}
        {data.list.isPending && <p className="text-muted-foreground">Loading…</p>}
        {data.list.isSuccess &&
          (shown.length === 0 ? (
            <p className="text-muted-foreground">
              {status === 'active'
                ? 'No goals or projects yet. Add one to group the blocks that work toward it.'
                : `Nothing ${statusNames[status].toLowerCase()}.`}
            </p>
          ) : (
            <ul aria-label="Goals & Projects" className="flex flex-col gap-2">
              {shown.map((goal) => {
                const inside = subItemsOf(data.goals, goal.id)
                return (
                  <li key={goal.id} className="rounded-xl border bg-card p-3">
                    <Link
                      to={`${goalsPage.path}/${goal.id}`}
                      className="font-medium hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {goal.title}
                    </Link>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                      {summary(goal)}
                    </p>
                    {goal.description && (
                      <p className="mt-1 line-clamp-2 text-sm whitespace-pre-wrap">
                        {goal.description}
                      </p>
                    )}
                    {inside.length > 0 && (
                      <ul
                        aria-label={`Inside ${goal.title}`}
                        className="mt-2 ml-3 flex flex-col gap-1 border-l pl-3"
                      >
                        {inside.map((sub) => (
                          <li key={sub.id} className="text-sm">
                            <Link
                              to={`${goalsPage.path}/${sub.id}`}
                              className={cn(
                                'hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                                sub.status !== 'active' && 'text-muted-foreground',
                                sub.status === 'done' && 'line-through',
                              )}
                            >
                              {sub.title}
                            </Link>
                            {sub.status !== 'active' && (
                              <span className="ml-1.5 text-xs text-muted-foreground">
                                ({statusNames[sub.status as GoalStatus].toLowerCase()})
                              </span>
                            )}
                            <span className="ml-2 inline-flex gap-x-3 text-xs text-muted-foreground">
                              {summary(sub)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          ))}
      </div>
      <GoalForm
        state={form}
        all={data.goals}
        onSave={(fields) => data.create(fields)}
        onClose={() => setForm(null)}
      />
    </Page>
  )
}
