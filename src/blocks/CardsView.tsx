import type { Block } from '@/data/blocks'
import { BlockCard } from './BlockCard'
import type { Group } from './grouping'
import type { TemplateLists } from './useTemplateLists'

/** Blocks as cards, in groups. Choosing one opens it */
export function CardsView({
  groups,
  lists,
  onOpen,
}: {
  groups: Group[]
  lists: TemplateLists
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
              <li key={block.id}>
                <button
                  type="button"
                  onClick={() => onOpen(block)}
                  className="h-full w-full rounded-xl border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <BlockCard block={block} lists={lists} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
