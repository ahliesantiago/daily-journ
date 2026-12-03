import { useQuery, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { hideTitle, listHidden, listTitles } from '@/data/suggestions'
import { cn } from '@/lib/utils'
import { suggestTitles, titleKey } from './suggestions'

/**
 * A text field that suggests titles of past blocks. Choose one with the mouse, or with the
 * arrow keys and Enter. Remove one with its X button, or with Delete while it is highlighted
 */
export function TitleInput({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const listId = useId()
  const queryClient = useQueryClient()
  // Past titles belong to the blocks, so changing a block refreshes them
  const history = useQuery({ queryKey: ['blocks', 'titles'], queryFn: listTitles })
  const hidden = useQuery({ queryKey: ['hidden_title_suggestions'], queryFn: listHidden })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [removeError, setRemoveError] = useState('')

  const suggestions = suggestTitles(history.data ?? [], hidden.data ?? [], value)
  const showing = open && suggestions.length > 0

  function choose(title: string) {
    onChange(title)
    setOpen(false)
    setActive(-1)
  }

  async function remove(title: string) {
    setRemoveError('')
    try {
      await hideTitle(titleKey(title))
      await queryClient.invalidateQueries({ queryKey: ['hidden_title_suggestions'] })
      setActive(-1)
    } catch {
      setRemoveError("Couldn't remove the suggestion. Try again")
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setOpen(false)
      setActive(-1)
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      // Moves through the suggestions, with "none highlighted" as one more stop
      const stops = suggestions.length + 1
      setActive((current) => ((current + 1 + step + stops) % stops) - 1)
      return
    }
    const chosen = showing ? suggestions[active] : undefined
    if (!chosen) return
    if (event.key === 'Enter') {
      // Picks the suggestion instead of saving the form
      event.preventDefault()
      choose(chosen)
    } else if (event.key === 'Delete') {
      event.preventDefault()
      void remove(chosen)
    }
  }

  return (
    <div className="relative">
      <Input
        id={id}
        role="combobox"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showing && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Suggested titles"
          // Keeps the field focused while the list is used with the mouse
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {suggestions.map((title, index) => (
            <li key={title} role="presentation" className="flex items-center">
              <div
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onClick={() => choose(title)}
                className={cn(
                  'min-w-0 flex-1 cursor-pointer truncate rounded-sm px-2 py-1.5 text-sm hover:bg-accent',
                  index === active && 'bg-accent',
                )}
              >
                {title}
              </div>
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Remove “${title}” from suggestions`}
                onClick={() => void remove(title)}
                className="rounded-sm p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {removeError && (
        <p role="alert" className="mt-1.5 text-sm text-destructive">
          {removeError}
        </p>
      )}
    </div>
  )
}
