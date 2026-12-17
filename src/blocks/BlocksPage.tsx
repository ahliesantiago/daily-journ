import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Filter as FilterIcon, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { BlockDialog, type BlockDialogState } from '@/calendar/BlockDialog'
import { addDays, toDay } from '@/calendar/dates'
import { openBlock } from '@/calendar/openBlock'
import { SelectionBar } from '@/calendar/SelectionBar'
import { useBlockActions } from '@/calendar/useBlockActions'
import { Button } from '@/components/ui/button'
import {
  blocks,
  type Block,
  type BlockFilter,
  type BlockSort,
  type RepeatState,
} from '@/data/blocks'
import {
  defaultSettings,
  fallbackDuration,
  saveSettings,
  type GroupOrder as Order,
} from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { Page } from '@/pages/Page'
import { blocks as blocksPage } from '@/pages/pages'
import { cn } from '@/lib/utils'
import { Loaded } from '@/templates/Loaded'
import { BlockItems } from './BlockItems'
import { BoardView } from './BoardView'
import { carryOn, withMove, type PendingMove } from './boardMove'
import { CardsView } from './CardsView'
import { childrenOf } from './family'
import { GanttView } from './GanttView'
import { ganttDays, ganttStart } from './ganttWindow'
import { GroupOrder } from './GroupOrder'
import { groupBlocks, groupings, inOrder, missingOf, type GroupBy, type Missing } from './grouping'
import { MatrixView } from './MatrixView'
import { moveBlock } from './moveBlock'
import {
  chosenOf,
  describeChosen,
  matches,
  narrowingKeys,
  narrowingOf,
  type NarrowingKey,
} from './narrowing'
import { NewBlock } from './NewBlock'
import { TimelineView } from './TimelineView'
import { useChosen } from './useChosen'
import { useTemplateLists } from './useTemplateLists'
import { sortBlocks, sorts } from './sorting'

type Filter = BlockFilter | 'unorganized'

const filters: { value: Filter; label: string }[] = [
  { value: 'latest', label: 'All' },
  { value: 'unscheduled', label: 'Unscheduled' },
  { value: 'repeating', label: 'Repeating' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'archived', label: 'Archived' },
  { value: 'unorganized', label: 'Unorganized' },
]

const views = [
  { value: 'list', label: 'List' },
  { value: 'cards', label: 'Cards' },
  { value: 'board', label: 'Board' },
  { value: 'matrix', label: 'Matrix' },
  { value: 'gantt', label: 'Gantt' },
  { value: 'timeline', label: 'Timeline' },
] as const

type View = (typeof views)[number]['value']

const emptyMessages: Record<Filter, string> = {
  latest: 'No blocks yet.',
  unscheduled: 'No unscheduled blocks.',
  repeating: 'No repeating blocks.',
  completed: 'No completed blocks.',
  cancelled: 'No cancelled blocks.',
  archived: 'No archived blocks.',
  unorganized: 'Every block is organized.',
}

const repeatStates: { value: RepeatState; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'ended', label: 'Ended' },
  { value: 'all', label: 'All' },
]

const narrowingLabels: Record<NarrowingKey, { label: string; any: string }> = {
  category: { label: 'Category', any: 'Any category' },
  tag: { label: 'Tag', any: 'Any tag' },
  type: { label: 'Type', any: 'Any type' },
  priority: { label: 'Priority', any: 'Any priority' },
}

const missingLabels: Record<Missing, string> = {
  category: 'No category',
  priority: 'No priority',
  schedule: 'No schedule',
}

const selectClass =
  'h-9 rounded-md border border-input bg-card px-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

/** The most blocks the other views load. The list shows its usual amount */
const viewCount = 300

export function BlocksPage() {
  const [filter, setFilter] = useState<Filter>('latest')
  const [view, setView] = useState<View>('list')
  const [by, setBy] = useState<GroupBy>('none')
  const [ordering, setOrdering] = useState(false)
  // Null until a sort is chosen: then frequency groups go by how often, and the rest newest first
  const [chosenSort, setSort] = useState<BlockSort | null>(null)
  const [showFinished, setShowFinished] = useState(false)
  const [missing, setMissing] = useState<Missing[]>(['category', 'priority', 'schedule'])
  const [repeats, setRepeats] = useState<RepeatState>('active')
  const [narrowingOpen, setNarrowingOpen] = useState(false)
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const [chartStart, setChartStart] = useState<string | null>(null)
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [error, setError] = useState('')
  const queryClient = useQueryClient()
  const saved = useSettings().data
  // Settings saved before a newer setting existed don't have it yet
  const settings = saved ? { ...defaultSettings, ...saved } : defaultSettings
  const { ready: lists, error: listsError } = useTemplateLists()
  // Filters live in the address, so a category or tag can link to its blocks
  const chosenFilters = chosenOf(params)
  const narrowing = narrowingOf(chosenFilters, lists)
  const narrowed = Object.keys(chosenFilters).length > 0

  function choose(key: NarrowingKey, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  // Frequency groups repeating blocks, in lists and cards, where nothing moves between groups
  const frequencyOffered = filter === 'repeating' && (view === 'list' || view === 'cards')
  const chosenBy = by === 'frequency' && !frequencyOffered ? 'none' : by
  // The board has columns, so it always has something to group by
  const grouping: GroupBy = view === 'board' && chosenBy === 'none' ? 'priority' : chosenBy
  // These views show blocks by date, so the filters of the lists don't apply to them
  const byDate = view === 'matrix' || view === 'gantt' || view === 'timeline'
  const fetched: BlockFilter = filter === 'unorganized' ? 'latest' : filter
  const wanted = chosenSort ?? (grouping === 'frequency' ? 'often' : 'newest')
  // How often only means something for repeating blocks
  const sort: BlockSort = wanted === 'often' && filter !== 'repeating' ? 'newest' : wanted
  // How often isn't saved, so those blocks are loaded newest first and put in order here
  const loadedBy: BlockSort = sort === 'often' ? 'newest' : sort
  const plain = view === 'list' && grouping === 'none'
  const count = plain ? undefined : viewCount
  const query = useQuery({
    queryKey: ['blocks', fetched, count ?? 'usual', chosenFilters, repeats, loadedBy],
    queryFn: () => blocks.list(fetched, count, narrowing, repeats, loadedBy),
    // Another sort, filter or view keeps the list on screen, faded, until the new one loads
    placeholderData: keepPreviousData,
    // Whether a priority is None is only known once the priorities are
    enabled: view !== 'gantt' && view !== 'timeline' && (!chosenFilters.priority || Boolean(lists)),
  })
  const today = toDay(new Date())
  const scope = `${filter}|${view}|${grouping}`
  const chosen = useChosen(scope)
  const actions = useBlockActions()
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  // A card moved to another column that waits for the check mark
  const [held, setHeld] = useState<{ scope: string; move: PendingMove } | null>(null)
  const waiting =
    held?.scope === scope && chosen.count === 1 && chosen.picked(held.move.block) ? held.move : null
  const first = chartStart ?? ganttStart(today, settings.weekStartsOn)
  const dated = useQuery({
    queryKey: ['blocks', 'dated', today, showFinished],
    queryFn: () => blocks.listDated(today, showFinished),
    enabled: view === 'timeline',
  })
  const span = useQuery({
    queryKey: ['blocks', 'range', first, addDays(first, ganttDays - 1)],
    queryFn: () => blocks.listForRange(first, addDays(first, ganttDays - 1)),
    enabled: view === 'gantt',
  })
  const defaultDuration = settings.defaultDurationMinutes || fallbackDuration
  const order = settings.groupOrder ?? {}

  async function open(block: Block) {
    setError('')
    try {
      setDialog(await openBlock(block.id, today, defaultDuration))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  async function finish(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
      chosen.clear()
      setHeld(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const hasSubBlocks = chosen.blocks.some(
    (block) =>
      childrenOf(directory.data ?? [], block.id).length > 0 ||
      (query.data ?? []).some((other) => other.parent_id === block.id),
  )

  async function reorder(ids: string[]) {
    if (grouping !== 'type' && grouping !== 'category') return
    const next: Order = { ...order, [grouping]: ids }
    setError('')
    queryClient.setQueryData(['settings'], { ...settings, groupOrder: next })
    try {
      await saveSettings({ groupOrder: next })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
    await queryClient.invalidateQueries({ queryKey: ['settings'] })
  }

  function shown(items: Block[]) {
    if (!lists) return items
    let found = sortBlocks(items, sort, lists)
    // Finished blocks only clutter the cards and the board, unless asked for
    if (filter === 'latest' && !plain && !showFinished) {
      found = found.filter((block) => block.status !== 'completed' && block.status !== 'cancelled')
    }
    if (filter === 'unorganized') {
      found = found.filter((block) =>
        missingOf(block, lists).some((reason) => missing.includes(reason)),
      )
    }
    return found
  }

  return (
    <Page page={blocksPage}>
      <div className="flex flex-col gap-4">
        {chosen.active && (
          <SelectionBar
            count={chosen.count}
            canSave={waiting !== null}
            onSave={
              view === 'board' && lists
                ? () =>
                    void finish(async () => {
                      if (!waiting) return
                      await moveBlock(waiting.block, grouping, waiting.from, waiting.to, lists)
                      await queryClient.invalidateQueries({ queryKey: ['blocks'] })
                    })
                : undefined
            }
            repeats={false}
            canFuture={false}
            hasSubBlocks={hasSubBlocks}
            restores={filter === 'archived'}
            note={
              chosen.blocks.some((block) => block.recurrence_kind !== 'none')
                ? 'Repeating blocks go with all their repeats.'
                : undefined
            }
            error={error}
            onCancel={() => {
              chosen.clear()
              setHeld(null)
            }}
            onArchive={() =>
              void finish(async () => {
                for (const block of chosen.blocks)
                  await actions.archive(block, filter !== 'archived')
              })
            }
            onDelete={(_, withSubBlocks) =>
              void finish(async () => {
                for (const block of chosen.blocks) {
                  await (withSubBlocks ? actions.removeTree(block) : actions.remove(block))
                }
              })
            }
          />
        )}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2',
            chosen.active && 'hidden',
          )}
        >
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {(byDate ? [] : filters).map(({ value, label }) => (
              <Button
                key={value}
                variant={filter === value ? 'default' : 'outline'}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {!adding && (
            <Button disabled={!lists} onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              New block
            </Button>
          )}
        </div>
        <div className={cn('flex flex-wrap items-center gap-2', chosen.active && 'hidden')}>
          <div role="group" aria-label="View" className="flex flex-wrap gap-1.5">
            {views.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant={view === value ? 'secondary' : 'outline'}
                aria-pressed={view === value}
                onClick={() => setView(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {view !== 'matrix' && (
            <>
              <label htmlFor="group-by" className="sr-only">
                Group by
              </label>
              <select
                id="group-by"
                value={grouping}
                onChange={(event) => setBy(event.target.value as GroupBy)}
                className={selectClass}
              >
                {groupings
                  .filter((item) => view !== 'board' || item.value !== 'none')
                  .filter((item) => frequencyOffered || item.value !== 'frequency')
                  .map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.value === 'none' ? item.label : `Group by ${item.label.toLowerCase()}`}
                    </option>
                  ))}
              </select>
              {grouping !== 'none' && grouping !== 'frequency' && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-pressed={ordering}
                  onClick={() => setOrdering(!ordering)}
                >
                  Order groups
                </Button>
              )}
            </>
          )}
          {((filter === 'latest' && !plain && !byDate) ||
            view === 'gantt' ||
            view === 'timeline') && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showFinished}
                onChange={(event) => setShowFinished(event.target.checked)}
              />
              Show finished
            </label>
          )}
          {!byDate && (
            <>
              <label htmlFor="sort-by" className="sr-only">
                Sort
              </label>
              <select
                id="sort-by"
                value={sort}
                onChange={(event) => setSort(event.target.value as BlockSort)}
                className={selectClass}
              >
                {sorts
                  .filter((item) => filter === 'repeating' || item.value !== 'often')
                  .map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
              </select>
            </>
          )}
          {filter === 'repeating' && !byDate && (
            <div role="group" aria-label="Repeats" className="flex gap-1">
              {repeatStates.map(({ value, label }) => (
                <Button
                  key={value}
                  size="sm"
                  variant={repeats === value ? 'secondary' : 'ghost'}
                  aria-pressed={repeats === value}
                  onClick={() => setRepeats(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}
          <Button
            size="sm"
            variant={narrowingOpen ? 'secondary' : 'outline'}
            aria-expanded={narrowingOpen}
            aria-controls="block-filters"
            onClick={() => setNarrowingOpen(!narrowingOpen)}
          >
            <FilterIcon aria-hidden />
            Filter
            {narrowed && (
              <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                {Object.keys(chosenFilters).length}
              </span>
            )}
          </Button>
          {filter === 'unorganized' && !byDate && (
            <fieldset className="flex flex-wrap items-center gap-3 text-sm">
              <legend className="sr-only">Missing</legend>
              {(Object.keys(missingLabels) as Missing[]).map((reason) => (
                <label key={reason} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={missing.includes(reason)}
                    onChange={(event) =>
                      setMissing(
                        event.target.checked
                          ? [...missing, reason]
                          : missing.filter((item) => item !== reason),
                      )
                    }
                  />
                  {missingLabels[reason]}
                </label>
              ))}
            </fieldset>
          )}
        </div>
        {narrowingOpen && lists && (
          <div
            id="block-filters"
            className={cn('flex flex-wrap items-center gap-2', chosen.active && 'hidden')}
          >
            {narrowingKeys.map((key) => {
              const options =
                key === 'category'
                  ? inOrder(lists.categories, order.category)
                  : key === 'type'
                    ? inOrder(lists.types, order.type)
                    : key === 'tag'
                      ? lists.tags
                      : [...lists.priorities].sort((a, b) => a.position - b.position)
              return (
                <label key={key} className="flex items-center gap-1.5 text-sm">
                  <span className="sr-only">{narrowingLabels[key].label}</span>
                  <select
                    value={chosenFilters[key] ?? ''}
                    onChange={(event) => choose(key, event.target.value)}
                    className={selectClass}
                  >
                    <option value="">{narrowingLabels[key].any}</option>
                    {options.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )
            })}
          </div>
        )}
        {narrowed && lists && (
          <ul
            aria-label="Filters"
            className={cn('flex flex-wrap gap-2', chosen.active && 'hidden')}
          >
            {describeChosen(chosenFilters, lists).map(({ key, name }) => (
              <li key={key}>
                <Button
                  size="xs"
                  variant="secondary"
                  aria-label={`Remove filter ${narrowingLabels[key].label}: ${name}`}
                  onClick={() => choose(key, '')}
                >
                  {narrowingLabels[key].label}: {name}
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {listsError && <p role="alert">{listsError.message}</p>}
        {error && <p role="alert">{error}</p>}
        {adding && lists && (
          <div className="max-w-2xl">
            <NewBlock title="block" lists={lists} onClose={() => setAdding(false)} />
          </div>
        )}
        {ordering &&
          lists &&
          grouping !== 'none' &&
          grouping !== 'frequency' &&
          view !== 'matrix' && (
            <GroupOrder
              by={grouping}
              groups={groupBlocks([], grouping, lists, order, true)}
              onChange={(ids) => void reorder(ids)}
            />
          )}
        {view === 'gantt' && lists && (
          <Loaded query={span}>
            {(all) => (
              <GanttView
                items={all.filter(
                  (block) =>
                    block.recurrence_kind === 'none' &&
                    matches(block, narrowing) &&
                    (showFinished ||
                      (block.status !== 'completed' && block.status !== 'cancelled')),
                )}
                by={grouping}
                lists={lists}
                first={first}
                today={today}
                onMove={(days) => setChartStart(addDays(first, days))}
                onOpen={(block) => void open(block)}
              />
            )}
          </Loaded>
        )}
        {view === 'timeline' && lists && (
          <Loaded query={dated}>
            {(all) => (
              <TimelineView
                items={all.filter(
                  (block) => (!block.auto_completes || showFinished) && matches(block, narrowing),
                )}
                by={grouping}
                lists={lists}
                today={today}
                onOpen={(block) => void open(block)}
              />
            )}
          </Loaded>
        )}
        {view !== 'gantt' && view !== 'timeline' && (
          <Loaded query={query}>
            {(all) => {
              const items = shown(all)
              if (items.length === 0) {
                return (
                  <p className="text-muted-foreground">
                    {narrowed ? 'No blocks match these filters.' : emptyMessages[filter]}
                  </p>
                )
              }
              if (!lists) return <p className="text-muted-foreground">Loading…</p>
              const groups = groupBlocks(items, grouping, lists, order, view === 'board')
              if (view === 'board') {
                return (
                  <BoardView
                    groups={withMove(groups, waiting)}
                    by={grouping}
                    lists={lists}
                    chosen={chosen}
                    onHold={(block, from, to) =>
                      setHeld((current) => {
                        const next = carryOn(current?.scope === scope ? current.move : null, {
                          block,
                          from,
                          to,
                        })
                        return next && { scope, move: next }
                      })
                    }
                    onOpen={(block) => void open(block)}
                    onMoved={() => queryClient.invalidateQueries({ queryKey: ['blocks'] })}
                  />
                )
              }
              if (view === 'matrix') {
                return (
                  <MatrixView
                    items={items}
                    lists={lists}
                    today={today}
                    rules={{
                      important: settings.matrixImportant,
                      urgentDays: settings.matrixUrgentDays,
                    }}
                    onOpen={(block) => void open(block)}
                  />
                )
              }
              if (view === 'cards') {
                return (
                  <CardsView
                    groups={groups}
                    lists={lists}
                    chosen={chosen}
                    onOpen={(block) => void open(block)}
                  />
                )
              }
              return (
                <div className="flex max-w-2xl flex-col gap-5">
                  {groups.map((group) => (
                    <section key={group.key} aria-label={group.label}>
                      {groups.length > 1 && (
                        <h2 className="mb-2 text-sm font-medium text-muted-foreground">
                          {group.label} <span className="font-normal">({group.items.length})</span>
                        </h2>
                      )}
                      <BlockItems items={group.items} lists={lists} chosen={chosen} />
                    </section>
                  ))}
                </div>
              )
            }}
          </Loaded>
        )}
      </div>
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={defaultDuration}
        day={today}
        onChange={setDialog}
      />
    </Page>
  )
}
