import { useQuery } from '@tanstack/react-query'
import { Copy, Maximize2 } from 'lucide-react'
import { useState } from 'react'
import { BlockDialog, type BlockDialogState } from '@/calendar/BlockDialog'
import { toDay } from '@/calendar/dates'
import { blockStatus } from '@/calendar/events'
import { saveForm } from '@/calendar/moveFamily'
import { openBlock } from '@/calendar/openBlock'
import { Button } from '@/components/ui/button'
import { blocks, type Block } from '@/data/blocks'
import { fallbackDuration } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { RepeatSaveDialog } from '@/habits/RepeatSaveDialog'
import { useRepeatSave } from '@/habits/useRepeatSave'
import { AddToDayMenu } from '@/planning/AddToDayMenu'
import { removeWhole } from '@/habits/versions'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { useChange } from '@/templates/helpers'
import { ItemRow } from '@/templates/ItemRow'
import type { Chosen } from './useChosen'
import { BlockForm } from './BlockForm'
import { copyState } from './copy'
import { DuplicateDialog } from './DuplicateDialog'
import { childrenOf } from './family'
import { describeSchedule, describeUntil } from './format'
import { describeRecurrence } from './recurrence'
import { statusLabels, type BlockStatus } from './statusStyles'
import type { TemplateLists } from './useTemplateLists'
import { BlockIcon } from './BlockIcon'

/** What kind of block it is, when, how it repeats and so on, in one line */
function detailsOf(block: Block, lists: TemplateLists, habit?: boolean, parent?: string) {
  const type = lists.types.find((item) => item.id === block.type_id)
  const priority = lists.priorities.find((item) => item.id === block.priority_id)
  return [
    !habit && type?.name,
    blockStatus(block) && statusLabels[blockStatus(block) as BlockStatus],
    block.habit_direction &&
      `${block.habit_direction === 'positive' ? 'Positive' : 'Negative'} habit`,
    !(habit && !block.start_date && !block.start_time) && describeSchedule(block),
    describeRecurrence(block, lists.frequencies) + describeUntil(block),
    block.completion_kind === 'goal' && `Goal: ${block.goal_amount} ${block.goal_unit}`,
    priority && !priority.is_none && `${priority.name} priority`,
    parent && `in ${parent}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** A block's icon and title, and its details under them: what sits beside its buttons */
function BlockHeading({ block, details }: { block: Block; details?: string }) {
  return (
    <>
      <p className="truncate font-medium" title={block.title}>
        <BlockIcon name={block.icon} />
        {block.title}
      </p>
      {details && <p className="line-clamp-2 text-sm text-muted-foreground">{details}</p>}
    </>
  )
}

/** A block's categories, tags and description, across the whole card under its heading */
function BlockSummary({ block, lists }: { block: Block; lists: TemplateLists }) {
  const labels = [
    ...lists.categories.filter((item) => block.category_ids.includes(item.id)),
    ...lists.tags.filter((item) => block.tag_ids.includes(item.id)),
  ]

  return (
    <>
      {/* One row of labels; any that don't fit are left out of sight */}
      {labels.length > 0 && (
        <ul className="mt-1.5 flex h-[1.375rem] flex-wrap gap-1.5 overflow-hidden">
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
        <p
          title={block.description}
          className="mt-1.5 line-clamp-2 text-sm whitespace-pre-line text-foreground/70"
        >
          {block.description}
        </p>
      )}
    </>
  )
}

/** Blocks listed one under another, each of which can be changed, linked and deleted */
export function BlockItems({
  items,
  lists,
  label,
  habits,
  chosen,
}: {
  /** Choosing blocks for quick actions */
  chosen?: Chosen
  items: Block[]
  lists: TemplateLists | undefined
  /** Names the list for screen readers */
  label?: string
  /** For a list of habits: shorter details, and which block each is inside */
  habits?: boolean
}) {
  const defaultDuration = useSettings().data?.defaultDurationMinutes ?? fallbackDuration
  const update = useChange('blocks', saveForm)
  const remove = useChange('blocks', removeWhole)
  const repeat = useRepeatSave(defaultDuration)
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [error, setError] = useState('')
  const [copying, setCopying] = useState<Block | null>(null)
  const today = toDay(new Date())

  async function showLinks(id: string) {
    setError('')
    try {
      setDialog(await openBlock(id, today, defaultDuration))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const parentOf = (block: Block) =>
    directory.data?.find((entry) => entry.id === block.parent_id)?.title

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <ul aria-label={label} className="flex flex-col gap-2">
        {items.map((block) => (
          <ItemRow
            key={block.id}
            label={block.title}
            heading={
              <BlockHeading
                block={block}
                details={
                  lists && detailsOf(block, lists, habits, habits ? parentOf(block) : undefined)
                }
              />
            }
            // As tall as a block needs, up to a limit; long details and descriptions are cut short
            className="max-h-44"
            picking={
              chosen && {
                active: chosen.active,
                picked: chosen.picked(block),
                toggle: () => chosen.toggle(block),
                begin: () => chosen.begin(block),
              }
            }
            onRemove={() => remove(block)}
            onRemoveAll={
              childrenOf(directory.data ?? [], block.id).length > 0
                ? () => remove(block, true)
                : undefined
            }
            extraActions={
              <>
                <AddToDayMenu block={block} />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Duplicate ${block.title}`}
                  onClick={() =>
                    childrenOf(directory.data ?? [], block.id).length > 0
                      ? setCopying(block)
                      : setDialog(copyState(block, false))
                  }
                >
                  <Copy aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Sub-blocks and related blocks of ${block.title}`}
                  onClick={() => void showLinks(block.id)}
                >
                  <Maximize2 aria-hidden />
                </Button>
              </>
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
                    // A repeating block asks how far the changes reach
                    if (initial && block.recurrence_kind !== 'none') {
                      await repeat.save(block, initial, values, today)
                    } else await update(block, values, defaultDuration, today)
                    close()
                  }}
                />
              ) : (
                <p className="text-muted-foreground">Loading…</p>
              )
            }
          >
            {lists && <BlockSummary block={block} lists={lists} />}
          </ItemRow>
        ))}
      </ul>
      {copying && (
        <DuplicateDialog
          title={copying.title}
          onChoose={(withSubBlocks) => {
            setDialog(copyState(copying, withSubBlocks))
            setCopying(null)
          }}
          onCancel={() => setCopying(null)}
        />
      )}
      <RepeatSaveDialog question={repeat.question} />
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={defaultDuration}
        day={today}
        onChange={setDialog}
      />
    </>
  )
}
