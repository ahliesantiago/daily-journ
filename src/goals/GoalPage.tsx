import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { isDay, toDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import type { GoalStatus } from '@/data/goals'
import { cn } from '@/lib/utils'
import { Page } from '@/pages/Page'
import { goals as goalsPage } from '@/pages/pages'
import type { Preset } from '@/stats/range'
import { Checklist } from './Checklist'
import { checklistCount, checklistOf, dueLabel, overdue, subItemsOf } from './goal'
import { GoalForm, type GoalFormState } from './GoalForm'
import { GoalProgress } from './GoalProgress'
import { LinkedBlocks } from './LinkedBlocks'
import { stepsDone } from './progress'
import { useGoalProgress } from './useGoalProgress'
import { useGoals } from './useGoals'

const back = (
  <Link
    to={goalsPage.path}
    className="inline-flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground md:mb-3"
  >
    <ArrowLeft aria-hidden className="size-4" />
    Goals & Projects
  </Link>
)

/** One item under Goals & Projects: its details, checklist and the items inside it */
export function GoalPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const data = useGoals()
  const [form, setForm] = useState<GoalFormState | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const today = toDay(new Date())
  const [preset, setPreset] = useState<Preset>('month')
  const [asked, setAsked] = useState(today)
  const anchor = isDay(asked) ? asked : today
  const { ready: lists } = useTemplateLists()

  const goal = data.goals.find((item) => item.id === id)
  // An item holding others counts their blocks and steps too
  const family = goal ? [goal.id, ...subItemsOf(data.goals, goal.id).map((sub) => sub.id)] : []
  const progress = useGoalProgress(family, preset, anchor)

  if (!goal) {
    return (
      <Page page={goalsPage} title="Item" above={back}>
        {data.list.isPending ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (
          <p className="text-muted-foreground">This item doesn’t exist, or was deleted.</p>
        )}
      </Page>
    )
  }

  const parent = data.goals.find((item) => item.id === goal.parent_id)
  const inside = subItemsOf(data.goals, goal.id)

  async function attempt(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }
  const setStatus = (status: GoalStatus) => attempt(() => data.setStatus(goal.id, status))

  return (
    <Page page={goalsPage} title={goal.title} above={back}>
      <div className="flex max-w-2xl flex-col gap-5">
        <div className="flex flex-col gap-2">
          <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            {goal.status !== 'active' && (
              <span className="font-medium">{goal.status === 'done' ? 'Done' : 'Archived'}</span>
            )}
            {parent && (
              <span>
                Inside{' '}
                <Link to={`${goalsPage.path}/${parent.id}`} className="underline">
                  {parent.title}
                </Link>
              </span>
            )}
            {goal.target_date && (
              <span className={cn(overdue(goal, today) && 'font-medium text-destructive')}>
                Target {goal.target_date}
                {goal.status === 'active' && ` · ${dueLabel(goal.target_date, today)}`}
              </span>
            )}
          </p>
          {goal.description && <p className="text-sm whitespace-pre-wrap">{goal.description}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setForm({ mode: 'edit', goal })}>
              <Pencil aria-hidden />
              Edit
            </Button>
            {goal.status === 'active' ? (
              <Button size="sm" variant="outline" onClick={() => void setStatus('done')}>
                <Check aria-hidden />
                Mark done
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => void setStatus('active')}>
                {goal.status === 'done' ? (
                  <RotateCcw aria-hidden />
                ) : (
                  <ArchiveRestore aria-hidden />
                )}
                {goal.status === 'done' ? 'Reopen' : 'Restore'}
              </Button>
            )}
            {goal.status !== 'archived' && (
              <Button size="sm" variant="outline" onClick={() => void setStatus('archived')}>
                <Archive aria-hidden />
                Archive
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
              <Trash2 aria-hidden />
              Delete
            </Button>
          </div>
          {confirming && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
              <span className="text-muted-foreground">
                Delete “{goal.title}”? It can’t be undone.
                {inside.length > 0 && ' The items inside it stay, on their own.'}
              </span>
              <Button
                size="sm"
                variant="destructive"
                onClick={() =>
                  void attempt(async () => {
                    await data.remove(goal.id)
                    await navigate(goalsPage.path)
                  })
                }
              >
                Confirm delete
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <GoalProgress
          steps={stepsDone(
            data.checklist.filter((step) => family.includes(step.goal_id)),
            progress.linked,
          )}
          preset={preset}
          anchor={anchor}
          range={progress.range}
          today={today}
          counted={progress.counted}
          onRange={(changes) => {
            if (changes.range) setPreset(changes.range)
            if (changes.date) setAsked(changes.date)
          }}
        />
        {progress.error && (
          <p role="alert" className="text-sm text-destructive">
            {progress.error.message}
          </p>
        )}

        <Checklist goalId={goal.id} steps={checklistOf(data.checklist, goal.id)} actions={data} />

        <LinkedBlocks
          goalId={goal.id}
          goalTitle={goal.title}
          linked={progress.linked.filter((block) => block.goal_ids?.includes(goal.id))}
          lists={lists ?? null}
          today={today}
        />

        {/* One level only, so an item inside another has none of its own */}
        {!parent && (
          <section aria-labelledby={`${goal.id}-inside`} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id={`${goal.id}-inside`} className="text-base font-medium">
                Inside it
              </h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setForm({ mode: 'new', parentId: goal.id })}
              >
                <Plus aria-hidden />
                New sub-item
              </Button>
            </div>
            {inside.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing inside it yet.</p>
            ) : (
              <ul aria-label={`Inside ${goal.title}`} className="flex flex-col gap-1">
                {inside.map((sub) => {
                  const count = checklistCount(checklistOf(data.checklist, sub.id))
                  return (
                    <li
                      key={sub.id}
                      className="flex flex-wrap items-baseline gap-x-3 rounded-md border bg-card px-3 py-2 text-sm"
                    >
                      <Link
                        to={`${goalsPage.path}/${sub.id}`}
                        className={cn(
                          'font-medium hover:underline',
                          sub.status === 'done' && 'text-muted-foreground line-through',
                        )}
                      >
                        {sub.title}
                      </Link>
                      {sub.target_date && sub.status === 'active' && (
                        <span
                          className={cn(
                            'text-xs text-muted-foreground',
                            overdue(sub, today) && 'font-medium text-destructive',
                          )}
                        >
                          {dueLabel(sub.target_date, today)}
                        </span>
                      )}
                      {count && (
                        <span className="text-xs text-muted-foreground">Checklist {count}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}
      </div>
      <GoalForm
        state={form}
        all={data.goals}
        onSave={(fields) =>
          form?.mode === 'edit' ? data.update(goal.id, fields) : data.create(fields)
        }
        onClose={() => setForm(null)}
      />
    </Page>
  )
}
