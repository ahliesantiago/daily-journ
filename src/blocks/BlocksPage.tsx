import { useQuery } from '@tanstack/react-query'
import { Network, Plus } from 'lucide-react'
import { useState } from 'react'
import { BlockDialog, type BlockDialogState } from '@/calendar/BlockDialog'
import { toDay } from '@/calendar/dates'
import { saveForm } from '@/calendar/moveFamily'
import { openBlock } from '@/calendar/openBlock'
import { Button } from '@/components/ui/button'
import { blocks, type Block, type BlockFilter } from '@/data/blocks'
import { fallbackDuration } from '@/data/settings'
import { HabitSaveDialog } from '@/habits/HabitSaveDialog'
import { HabitsList } from '@/habits/HabitsList'
import { useHabitSave } from '@/habits/useHabitSave'
import { isReusable, removeWhole } from '@/habits/versions'
import { blockStatus } from '@/calendar/events'
import { childrenOf } from './family'
import { useSettings } from '@/data/useSettings'
import { Page } from '@/pages/Page'
import { blocks as blocksPage } from '@/pages/pages'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { useChange } from '@/templates/helpers'
import { ItemRow } from '@/templates/ItemRow'
import { Loaded } from '@/templates/Loaded'
import { BlockForm } from './BlockForm'
import { describeSchedule, describeUntil } from './format'
import { describeRecurrence } from './recurrence'
import { statusLabels, type BlockStatus } from './statusStyles'
import { useTemplateLists, type TemplateLists } from './useTemplateLists'

/** Habits have a list of their own, by day */
type Filter = BlockFilter | 'habits'

const filters: { value: Filter; label: string }[] = [
  { value: 'latest', label: 'Latest' },
  { value: 'unscheduled', label: 'Unscheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'habits', label: 'Habits' },
]

const emptyMessages: Record<BlockFilter, string> = {
  latest: 'No blocks yet.',
  unscheduled: 'No unscheduled blocks.',
  completed: 'No completed blocks.',
  cancelled: 'No cancelled blocks.',
}

function BlockSummary({ block, lists }: { block: Block; lists: TemplateLists }) {
  const type = lists.types.find((item) => item.id === block.type_id)
  const priority = lists.priorities.find((item) => item.id === block.priority_id)
  const labels = [
    ...lists.categories.filter((item) => block.category_ids.includes(item.id)),
    ...lists.tags.filter((item) => block.tag_ids.includes(item.id)),
  ]
  const details = [
    type?.name,
    blockStatus(block) && statusLabels[blockStatus(block) as BlockStatus],
    block.habit_direction &&
      `${block.habit_direction === 'positive' ? 'Positive' : 'Negative'} habit`,
    describeSchedule(block),
    describeRecurrence(block, lists.frequencies) + describeUntil(block),
    block.completion_kind === 'goal' && `Goal: ${block.goal_amount} ${block.goal_unit}`,
    priority && !priority.is_none && `${priority.name} priority`,
  ].filter(Boolean)

  return (
    <>
      <p className="font-medium">{block.title}</p>
      <p className="text-sm text-muted-foreground">{details.join(' · ')}</p>
      {labels.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {labels.map((item) => (
            <li
              key={item.id}
              className={cn(
                'rounded-full px-2.5 py-0.5 text-xs font-medium',
                colorClass(item.color),
              )}
            >
              {item.name}
            </li>
          ))}
        </ul>
      )}
      {block.description && (
        <p className="mt-1.5 text-sm whitespace-pre-line">{block.description}</p>
      )}
    </>
  )
}

export function BlocksPage() {
  const [filter, setFilter] = useState<Filter>('latest')
  const [adding, setAdding] = useState(false)
  const listed: BlockFilter = filter === 'habits' ? 'latest' : filter
  const query = useQuery({ queryKey: ['blocks', listed], queryFn: () => blocks.list(listed) })
  const { ready: lists, error: listsError } = useTemplateLists()
  const defaultDuration = useSettings().data?.defaultDurationMinutes ?? fallbackDuration
  const create = useChange('blocks', blocks.create)
  const update = useChange('blocks', saveForm)
  const remove = useChange('blocks', removeWhole)
  const habit = useHabitSave(defaultDuration)
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [dialogError, setDialogError] = useState('')
  const today = toDay(new Date())

  async function showLinks(id: string) {
    setDialogError('')
    try {
      setDialog(await openBlock(id, today, defaultDuration))
    } catch (caught) {
      setDialogError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  return (
    <Page page={blocksPage}>
      <div className="flex max-w-2xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {filters.map(({ value, label }) => (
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
        {listsError && <p role="alert">{listsError.message}</p>}
        {dialogError && <p role="alert">{dialogError}</p>}
        {adding && lists && (
          <section aria-label="Add a block" className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-medium">New block</h2>
            <BlockForm
              lists={lists}
              defaultDuration={defaultDuration}
              submitLabel="Add block"
              onCancel={() => setAdding(false)}
              onSave={async (values) => {
                await create(values)
                setAdding(false)
              }}
            />
          </section>
        )}
        {filter === 'habits' ? (
          lists && <HabitsList lists={lists} />
        ) : (
          <Loaded query={query}>
            {(items) =>
              items.length === 0 ? (
                <p className="text-muted-foreground">{emptyMessages[listed]}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {items.map((block) => (
                    <ItemRow
                      key={block.id}
                      label={block.title}
                      onRemove={() => remove(block)}
                      onRemoveAll={
                        childrenOf(directory.data ?? [], block.id).length > 0
                          ? () => remove(block, true)
                          : undefined
                      }
                      extraActions={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Sub-blocks and related blocks of ${block.title}`}
                          onClick={() => void showLinks(block.id)}
                        >
                          <Network aria-hidden />
                        </Button>
                      }
                      edit={(close) =>
                        lists ? (
                          <BlockForm
                            block={block}
                            lists={lists}
                            defaultDuration={defaultDuration}
                            submitLabel="Save"
                            onCancel={close}
                            onSave={async (values, initial) => {
                              if (initial && isReusable(block))
                                await habit.save(block, initial, values, today)
                              else await update(block, values, defaultDuration, today)
                              close()
                            }}
                          />
                        ) : (
                          <p className="text-muted-foreground">Loading…</p>
                        )
                      }
                    >
                      {lists ? (
                        <BlockSummary block={block} lists={lists} />
                      ) : (
                        <p className="font-medium">{block.title}</p>
                      )}
                    </ItemRow>
                  ))}
                </ul>
              )
            }
          </Loaded>
        )}
      </div>
      <HabitSaveDialog question={habit.question} />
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
