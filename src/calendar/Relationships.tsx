import { useId, useState } from 'react'
import { ancestorsOf, attachable, canAddChild, childrenOf } from '@/blocks/family'
import { Button } from '@/components/ui/button'
import { blocks, relations, type Block, type BlockEntry } from '@/data/blocks'
import { syncParents } from '@/habits/sync'
import { useChange } from '@/templates/helpers'
import { useFamily } from './useFamily'

/** A list of blocks, each one opening on click and with a button to take it away */
function Entries({
  label,
  entries,
  removeLabel,
  onOpen,
  onRemove,
}: {
  label: string
  entries: BlockEntry[]
  removeLabel: string
  onOpen: (id: string) => void
  onRemove: (id: string) => void
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-1">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-center gap-2">
          <Button
            type="button"
            variant="link"
            className="h-auto min-w-0 justify-start p-0 whitespace-normal"
            onClick={() => onOpen(entry.id)}
          >
            {entry.title}
          </Button>
          {entry.status === 'completed' && (
            <span className="text-xs text-muted-foreground">Completed</span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="ml-auto"
            aria-label={`${removeLabel} “${entry.title}”`}
            onClick={() => onRemove(entry.id)}
          >
            {removeLabel}
          </Button>
        </li>
      ))}
    </ul>
  )
}

/** Picks one of some blocks and does something with it */
function Picker({
  label,
  action,
  options,
  onPick,
}: {
  label: string
  action: string
  options: BlockEntry[]
  onPick: (id: string) => void
}) {
  const id = useId()
  const [chosen, setChosen] = useState('')
  if (options.length === 0) return null

  return (
    <div className="flex items-end gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <label htmlFor={id} className="text-sm text-muted-foreground">
          {label}
        </label>
        <select
          id={id}
          value={chosen}
          onChange={(event) => setChosen(event.target.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        >
          <option value="">Choose a block…</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title}
            </option>
          ))}
        </select>
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={!chosen}
        onClick={() => {
          onPick(chosen)
          setChosen('')
        }}
      >
        {action}
      </Button>
    </div>
  )
}

/** Taking a block out of its parent also ends the ways it belonged to the parent's days */
const leave = { parent_id: null, parent_day: null, follows_parent: false }

/** A block's parent, sub-blocks and related blocks */
export function Relationships({
  block,
  day,
  onOpen,
  onNewSubBlock,
  habitType,
}: {
  habitType: string | undefined
  block: Block
  day: string
  onOpen: (id: string) => void
  onNewSubBlock: () => void
}) {
  const family = useFamily(day)
  const patch = useChange('blocks', blocks.patch)
  const resync = useChange('blocks', syncParents)
  const relate = useChange('block_relations', relations.add)
  const unrelate = useChange('block_relations', relations.remove)
  const [error, setError] = useState('')
  const [rule, setRule] = useState(block.parent_rule)
  const ruleId = useId()

  async function changeRule(next: string) {
    setRule(next)
    await run(async () => {
      await patch(block.id, { parent_rule: next })
      // The new rule applies to the day being looked at straight away
      await resync(block.id, day)
    })
  }

  async function run(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const { directory } = family
  const parent = ancestorsOf(directory, block.id)[0]
  const children = childrenOf(directory, block.id)
  // Only a habit with sub-habits is completed by them
  const hasSubHabits =
    block.type_id === habitType && children.some((child) => child.type_id === habitType)
  const relatedIds = new Set(
    family.relations.flatMap(({ block_a, block_b }) =>
      block_a === block.id ? [block_b] : block_b === block.id ? [block_a] : [],
    ),
  )
  const related = directory.filter((entry) => relatedIds.has(entry.id))

  return (
    <div className="mt-6 flex flex-col gap-5 border-t pt-4">
      {parent && (
        <section aria-label="Parent block">
          <h3 className="mb-1 text-sm font-medium">Part of</h3>
          <Entries
            label="Parent block"
            entries={[parent]}
            removeLabel="Detach from"
            onOpen={onOpen}
            onRemove={() => void run(() => patch(block.id, leave))}
          />
        </section>
      )}
      <section aria-label="Sub-blocks" className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Sub-blocks</h3>
        {children.length > 0 && (
          <Entries
            label="Sub-blocks"
            entries={children}
            removeLabel="Detach"
            onOpen={onOpen}
            onRemove={(id) => void run(() => patch(id, leave))}
          />
        )}
        {hasSubHabits && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ruleId} className="text-sm text-muted-foreground">
              This habit completes when
            </label>
            <select
              id={ruleId}
              value={rule}
              onChange={(event) => void changeRule(event.target.value)}
              className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
            >
              <option value="all">All its sub-habits are done</option>
              <option value="any">Any one sub-habit is done</option>
            </select>
          </div>
        )}
        {canAddChild(directory, block.id) ? (
          <>
            <Button type="button" variant="outline" className="self-start" onClick={onNewSubBlock}>
              New sub-block
            </Button>
            <Picker
              label="Attach an existing block"
              action="Attach"
              options={attachable(directory, block.id).filter((entry) => !entry.replaced_by)}
              onPick={(id) => void run(() => patch(id, { ...leave, parent_id: block.id }))}
            />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Blocks nest at most 3 levels deep.</p>
        )}
      </section>
      <section aria-label="Related blocks" className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Related blocks</h3>
        {related.length > 0 && (
          <Entries
            label="Related blocks"
            entries={related}
            removeLabel="Unlink"
            onOpen={onOpen}
            onRemove={(id) => void run(() => unrelate(block.id, id))}
          />
        )}
        <Picker
          label="Relate another block"
          action="Relate"
          options={directory.filter(
            (entry) => entry.id !== block.id && !entry.replaced_by && !relatedIds.has(entry.id),
          )}
          onPick={(id) => void run(() => relate(block.id, id))}
        />
      </section>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
