import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { useLongPress } from '@/lib/useLongPress'
import { BlockCard } from './BlockCard'
import type { Group } from './grouping'
import type { Chosen } from './useChosen'
import type { TemplateLists } from './useTemplateLists'

function Card({
  block,
  lists,
  chosen,
  onOpen,
}: {
  block: Block
  lists: TemplateLists
  chosen?: Chosen
  onOpen: (block: Block) => void
}) {
  const hold = useLongPress(() => chosen && !chosen.active && chosen.begin(block))
  const picked = chosen?.picked(block) ?? false

  return (
    <li>
      <button
        type="button"
        aria-pressed={chosen?.active ? picked : undefined}
        {...hold.props}
        onClick={(event) => {
          if (hold.ignoreClick()) return
          if (chosen && (chosen.active || event.shiftKey || event.metaKey || event.ctrlKey)) {
            chosen.toggle(block)
          } else onOpen(block)
        }}
        className={cn(
          'h-full w-full rounded-xl border bg-card p-3 text-left transition-colors select-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
          picked && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
        )}
      >
        <BlockCard block={block} lists={lists} />
      </button>
    </li>
  )
}

/** Blocks as cards, in groups. Choosing one opens it */
export function CardsView({
  groups,
  lists,
  chosen,
  onOpen,
}: {
  groups: Group[]
  lists: TemplateLists
  /** Choosing blocks for quick actions */
  chosen?: Chosen
  onOpen: (block: Block) => void
}) {
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <section key={group.key} aria-label={group.label}>
          {groups.length > 1 && (
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">
              {group.label} <span className="font-normal">({group.items.length})</span>
            </h2>
          )}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2">
            {group.items.map((block) => (
              <Card key={block.id} block={block} lists={lists} chosen={chosen} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
