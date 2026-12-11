import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { BlockIcon } from '@/blocks/BlockIcon'
import { describeRecurrence } from '@/blocks/recurrence'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { habitTypeOf } from '@/habits/habit'
import { canAddTo } from './plan'

/**
 * Instead of a new block, one that exists: a repeating block or habit gets another instance,
 * and a one-time block waiting for a date gets this one
 */
export function LinkExisting({
  day,
  lists,
  busy,
  onChoose,
  onBack,
}: {
  day: string
  lists: TemplateLists
  /** While the chosen block is being put on the day */
  busy: boolean
  onChoose: (block: Block) => void
  onBack: () => void
}) {
  const [search, setSearch] = useState('')
  const habits = habitTypeOf(lists.types)
  const query = useQuery({
    queryKey: ['blocks', 'plannable', habits],
    queryFn: () => blocks.listPlannable(habits),
  })
  const found = (query.data ?? []).filter(
    (block) =>
      canAddTo(block, day) && block.title.toLowerCase().includes(search.trim().toLowerCase()),
  )

  return (
    <div className="flex flex-col gap-3">
      <Input
        aria-label="Search blocks"
        placeholder="Search…"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {query.isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
      {query.isError && <p role="alert">{query.error.message}</p>}
      {query.isSuccess &&
        (found.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {search.trim() ? 'No blocks match.' : 'No repeating or undated blocks to link.'}
          </p>
        ) : (
          <ul
            aria-label="Existing blocks"
            className="flex max-h-80 flex-col gap-1.5 overflow-y-auto"
          >
            {found.map((block) => (
              <li key={block.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onChoose(block)}
                  className="w-full rounded-md border px-3 py-2 text-left hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
                >
                  <span className="block text-sm font-medium">
                    <BlockIcon name={block.icon} />
                    {block.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {[
                      lists.types.find((type) => type.id === block.type_id)?.name,
                      describeRecurrence(block, lists.frequencies) || 'No date',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
      <Button variant="outline" className="self-start" onClick={onBack}>
        Back to new block
      </Button>
    </div>
  )
}
