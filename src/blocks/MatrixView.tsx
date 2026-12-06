import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { BlockCard } from './BlockCard'
import { importantPriorities, inMatrix, quadrantOf, quadrants, type MatrixRules } from './matrix'
import type { TemplateLists } from './useTemplateLists'

/** Open blocks in four parts, by whether they are important and whether they are urgent */
export function MatrixView({
  items,
  lists,
  today,
  rules,
  onOpen,
}: {
  items: Block[]
  lists: TemplateLists
  today: string
  rules: MatrixRules
  onOpen: (block: Block) => void
}) {
  const open = items.filter(inMatrix)
  const important = [...importantPriorities(lists.priorities, rules.important)]
    .map((id) => lists.priorities.find((priority) => priority.id === id)?.name)
    .filter(Boolean)

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-3xl text-sm text-muted-foreground">
        Important: {important.length ? important.join(' or ') : 'nothing chosen'} priority. Urgent:
        dated {rules.urgentDays === 0 ? 'today' : `within ${rules.urgentDays} days`} or overdue.
        Repeating blocks and habits aren’t shown. Change these in Settings.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {quadrants.map(({ value, title, hint }) => {
          const here = open.filter(
            (block) => quadrantOf(block, today, rules, lists.priorities) === value,
          )
          return (
            <section
              key={value}
              aria-label={title}
              className={cn(
                'flex min-h-40 flex-col gap-2 rounded-xl border p-3',
                value === 'first' ? 'bg-primary/5' : 'bg-muted/40',
              )}
            >
              <h2 className="text-sm font-medium">
                {title}{' '}
                <span className="font-normal text-muted-foreground">
                  · {hint} ({here.length})
                </span>
              </h2>
              <ul className="flex flex-col gap-2">
                {here.map((block) => (
                  <li key={block.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(block)}
                      className="w-full rounded-lg border bg-card p-2.5 text-left shadow-xs hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <BlockCard block={block} lists={lists} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
