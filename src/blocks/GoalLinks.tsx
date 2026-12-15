import { useQuery } from '@tanstack/react-query'
import { Link2, X } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { goals } from '@/data/goals'
import { cn } from '@/lib/utils'

/**
 * The Goals & Projects items a block is linked to. Only their names are loaded at first. The
 * rest are loaded when a link is being added, to search through
 */
export function GoalLinks({
  chosen,
  onChange,
}: {
  chosen: string[]
  onChange: (chosen: string[]) => void
}) {
  const id = useId()
  const [searching, setSearching] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)

  // The names of what is linked. Ones linked just now come from the full list
  const linked = useQuery({
    queryKey: ['goals', 'titles', [...chosen].sort()],
    queryFn: () => goals.titles(chosen),
    enabled: chosen.length > 0,
    placeholderData: (previous) => previous,
  })
  const all = useQuery({ queryKey: ['goals'], queryFn: goals.list, enabled: searching })
  const nameOf = (goalId: string) =>
    all.data?.find((goal) => goal.id === goalId)?.title ??
    linked.data?.find((goal) => goal.id === goalId)?.title

  const query = text.trim().toLowerCase()
  const options = (all.data ?? [])
    .filter((goal) => goal.status === 'active' && !chosen.includes(goal.id))
    .filter((goal) => goal.title.toLowerCase().includes(query))
    .slice(0, 20)

  function choose(goalId: string) {
    onChange([...chosen, goalId])
    setText('')
    setActive(0)
  }

  function stop() {
    setSearching(false)
    setText('')
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && options.length) {
      event.preventDefault()
      setActive((active + 1) % options.length)
    } else if (event.key === 'ArrowUp' && options.length) {
      event.preventDefault()
      setActive((active - 1 + options.length) % options.length)
    } else if (event.key === 'Enter') {
      // Keeps the form from being sent while an item is being chosen
      event.preventDefault()
      const option = options[Math.min(active, options.length - 1)]
      if (option) choose(option.id)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      stop()
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">Goals & Projects</span>
      {chosen.length > 0 && (
        <ul aria-label="Linked goals and projects" className="flex flex-wrap gap-1">
          {chosen.map((goalId) => {
            const name = nameOf(goalId) ?? '…'
            return (
              <li
                key={goalId}
                className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pr-1 pl-2.5 text-xs font-medium"
              >
                {name}
                <button
                  type="button"
                  aria-label={`Unlink ${name}`}
                  onClick={() => onChange(chosen.filter((other) => other !== goalId))}
                  className="rounded-full p-0.5 hover:bg-black/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none dark:hover:bg-white/10"
                >
                  <X aria-hidden className="size-3" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {searching ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <Input
              role="combobox"
              aria-label="Find a goal or project"
              aria-expanded={options.length > 0}
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={options.length ? `${id}-option-${active}` : undefined}
              autoComplete="off"
              autoFocus
              placeholder="Find a goal or project"
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Stop linking"
              className="size-9 shrink-0"
              onClick={stop}
            >
              <X aria-hidden />
            </Button>
          </div>
          {all.isPending ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : all.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {all.error.message}
            </p>
          ) : options.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {query ? `Nothing active matches “${text.trim()}”.` : 'No other active items.'}
            </p>
          ) : (
            <ul
              id={`${id}-list`}
              role="listbox"
              aria-label="Goals and projects"
              className="max-h-48 overflow-y-auto rounded-lg border bg-card p-1"
            >
              {options.map((goal, index) => (
                <li
                  key={goal.id}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={index === active}
                  onClick={() => choose(goal.id)}
                  onMouseEnter={() => setActive(index)}
                  className={cn(
                    'cursor-pointer rounded-md px-2 py-1.5 text-sm',
                    index === active && 'bg-muted',
                  )}
                >
                  {goal.title}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => setSearching(true)}
        >
          <Link2 aria-hidden />
          Link to a goal or project
        </Button>
      )}
    </div>
  )
}
