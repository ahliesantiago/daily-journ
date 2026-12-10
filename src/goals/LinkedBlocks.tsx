import { useQuery } from '@tanstack/react-query'
import { Link2, Plus, Unlink } from 'lucide-react'
import { useState } from 'react'
import { NewBlock } from '@/blocks/NewBlock'
import { describeRecurrence } from '@/blocks/recurrence'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { BlockDialog, type BlockDialogState } from '@/calendar/BlockDialog'
import { blockStatus } from '@/calendar/events'
import { openBlock } from '@/calendar/openBlock'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { fallbackDuration } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { useChange } from '@/templates/helpers'
import { BlockIcon } from '@/blocks/BlockIcon'

const statusNames: Record<string, string> = {
  completed: 'Done',
  skipped: 'Skipped',
  cancelled: 'Cancelled',
}

/** When it happens, or how it repeats, and how it ended up */
function detailsOf(block: Block, lists: TemplateLists | null) {
  const parts = [block.habit_direction ? 'Habit' : null]
  if (block.recurrence_kind === 'none') {
    parts.push(block.start_date ?? 'No date')
    const status = blockStatus(block)
    if (status) parts.push(statusNames[status] ?? status)
  } else {
    parts.push(describeRecurrence(block, lists?.frequencies ?? []))
  }
  return parts.filter(Boolean).join(' · ')
}

/** The blocks linked to an item, with ways to add, link, open and unlink them */
export function LinkedBlocks({
  goalId,
  goalTitle,
  linked,
  lists,
  today,
}: {
  goalId: string
  goalTitle: string
  /** The blocks linked to this item itself, not to the items inside it */
  linked: Block[]
  lists: TemplateLists | null
  today: string
}) {
  const defaultDuration = useSettings().data?.defaultDurationMinutes ?? fallbackDuration
  const [adding, setAdding] = useState(false)
  const [linking, setLinking] = useState(false)
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [error, setError] = useState('')
  const unlink = useChange('blocks', (blockId: string) => blocks.unlinkGoal(blockId, goalId))

  async function attempt(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const sorted = [...linked].sort((a, b) => a.title.localeCompare(b.title))
  return (
    <section aria-labelledby={`${goalId}-blocks`} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${goalId}-blocks`} className="text-base font-medium">
          Linked blocks
        </h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={!lists} onClick={() => setAdding(true)}>
            <Plus aria-hidden />
            Add a block
          </Button>
          <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
            <Link2 aria-hidden />
            Link existing
          </Button>
        </div>
      </div>
      {adding && lists && (
        <NewBlock title="block" goalIds={[goalId]} lists={lists} onClose={() => setAdding(false)} />
      )}
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No blocks linked yet. Tasks, habits and events can all work toward it.
        </p>
      ) : (
        <ul aria-label={`Blocks linked to ${goalTitle}`} className="flex flex-col gap-1">
          {sorted.map((block) => {
            const status = block.recurrence_kind === 'none' ? blockStatus(block) : null
            return (
              <li key={block.id} className="flex items-center gap-2 rounded-md border bg-card">
                <button
                  type="button"
                  onClick={() =>
                    void attempt(async () =>
                      setDialog(await openBlock(block.id, today, defaultDuration)),
                    )
                  }
                  className="flex min-w-0 flex-1 flex-col rounded-md px-3 py-1.5 text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      'truncate text-sm',
                      status && 'text-muted-foreground',
                      status === 'completed' && 'line-through',
                    )}
                  >
                    <BlockIcon name={block.icon} />
                    {block.title}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {detailsOf(block, lists)}
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Unlink “${block.title}”`}
                  title="Unlink"
                  onClick={() => void attempt(() => unlink(block.id))}
                  className="mr-1"
                >
                  <Unlink aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <LinkDialog
        open={linking}
        goalId={goalId}
        goalTitle={goalTitle}
        linked={linked}
        onClose={() => setLinking(false)}
      />
      {lists && (
        <BlockDialog
          state={dialog}
          lists={lists}
          defaultDuration={defaultDuration}
          day={today}
          onChange={setDialog}
        />
      )}
    </section>
  )
}

/** Finds blocks by name to link to an item */
function LinkDialog({
  open,
  goalId,
  goalTitle,
  linked,
  onClose,
}: {
  open: boolean
  goalId: string
  goalTitle: string
  linked: Block[]
  onClose: () => void
}) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const directory = useQuery({
    queryKey: ['blocks', 'directory'],
    queryFn: blocks.directory,
    enabled: open,
  })
  const link = useChange('blocks', (blockId: string) => blocks.linkGoal(blockId, goalId))

  const search = typed.trim().toLowerCase()
  const found = (directory.data ?? [])
    // A habit changed from a date is found once, as it is now
    .filter((entry) => !entry.replaced_by && !linked.some((block) => block.id === entry.id))
    .filter((entry) => !search || entry.title.toLowerCase().includes(search))
    .sort((a, b) => a.title.localeCompare(b.title))
    .slice(0, 50)

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        title="Link existing"
        description={`Choose blocks to link to ${goalTitle}`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-md"
      >
        <div className="flex flex-col gap-3">
          <Input
            aria-label="Find a block"
            placeholder="Find a block by name"
            value={typed}
            autoFocus
            onChange={(event) => setTyped(event.target.value)}
          />
          {directory.isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
          {directory.isSuccess &&
            (found.length === 0 ? (
              <p className="text-sm text-muted-foreground">No blocks to link.</p>
            ) : (
              <ul
                aria-label="Blocks to link"
                className="flex max-h-72 flex-col gap-1 overflow-y-auto"
              >
                {found.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center gap-2 rounded-md border px-3 py-1"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm">{entry.title}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Link “${entry.title}”`}
                      onClick={() =>
                        void (async () => {
                          setError('')
                          try {
                            await link(entry.id)
                          } catch (caught) {
                            setError(
                              caught instanceof Error ? caught.message : 'Something went wrong',
                            )
                          }
                        })()
                      }
                    >
                      Link
                    </Button>
                  </li>
                ))}
              </ul>
            ))}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
