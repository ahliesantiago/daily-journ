import { useId, useState } from 'react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { Goal, GoalFields } from '@/data/goals'
import { EditorForm, Field } from '@/templates/fields'
import { parse } from '@/templates/helpers'
import { goalSchema, subItemsOf } from './goal'

const fieldClass =
  'w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

/** What the dialog is for: a new item, maybe inside another, or one to change */
export type GoalFormState = { mode: 'new'; parentId: string | null } | { mode: 'edit'; goal: Goal }

/** Adds or changes an item under Goals & Projects */
export function GoalForm({
  state,
  all,
  onSave,
  onClose,
}: {
  state: GoalFormState | null
  all: Goal[]
  onSave: (fields: GoalFields) => Promise<unknown>
  onClose: () => void
}) {
  const editing = state?.mode === 'edit'
  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={editing ? 'Edit item' : 'New item'}
        description={editing ? 'Change the item' : 'Add a goal or project'}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-md"
      >
        {state && <Fields state={state} all={all} onSave={onSave} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function Fields({
  state,
  all,
  onSave,
  onClose,
}: {
  state: GoalFormState
  all: Goal[]
  onSave: (fields: GoalFields) => Promise<unknown>
  onClose: () => void
}) {
  const id = useId()
  const goal = state.mode === 'edit' ? state.goal : null
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [targetDate, setTargetDate] = useState(goal?.target_date ?? '')
  const [parentId, setParentId] = useState(
    goal ? (goal.parent_id ?? '') : state.mode === 'new' ? (state.parentId ?? '') : '',
  )
  // One level only: an item holding others stays on its own
  const holdsOthers = goal ? subItemsOf(all, goal.id).length > 0 : false
  const parents = all.filter((other) => other.parent_id === null && other.id !== goal?.id)

  return (
    <EditorForm
      submitLabel={goal ? 'Save' : 'Add item'}
      onCancel={onClose}
      onSubmit={async () => {
        const fields = parse(goalSchema, {
          title,
          description,
          target_date: targetDate || null,
          parent_id: parentId || null,
        })
        await onSave(fields)
        onClose()
      }}
    >
      <Field label="Name" htmlFor={`${id}-title`}>
        <Input
          id={`${id}-title`}
          value={title}
          autoFocus
          placeholder="e.g. Learn Python"
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <Field label="Description (optional)" htmlFor={`${id}-description`}>
        <textarea
          id={`${id}-description`}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={`${fieldClass} py-2`}
        />
      </Field>
      <Field label="Target date (optional)" htmlFor={`${id}-target`}>
        <Input
          id={`${id}-target`}
          type="date"
          value={targetDate}
          onChange={(event) => setTargetDate(event.target.value)}
          className="w-auto"
        />
      </Field>
      <Field label="Inside" htmlFor={`${id}-parent`}>
        <select
          id={`${id}-parent`}
          value={parentId}
          disabled={holdsOthers}
          onChange={(event) => setParentId(event.target.value)}
          className={`${fieldClass} h-9`}
        >
          <option value="">Nothing (on its own)</option>
          {parents.map((other) => (
            <option key={other.id} value={other.id}>
              {other.title}
            </option>
          ))}
        </select>
      </Field>
      {holdsOthers && (
        <p className="-mt-2 text-xs text-muted-foreground">
          It holds other items, so it stays on its own.
        </p>
      )}
    </EditorForm>
  )
}
