import { Plus, X } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import { Pill } from './CategoryPicker'

interface Tag {
  id: string
  name: string
  color: string
}

type Option = { kind: 'tag'; tag: Tag } | { kind: 'new'; name: string }

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * A block's tags: the chosen ones, and a field that suggests existing tags as their names are
 * typed. A name no tag has yet can be added as a new tag, which is made when the block is saved
 */
export function TagInput({
  tags,
  chosen,
  added,
  onChange,
}: {
  tags: Tag[]
  chosen: string[]
  /** Names of new tags, made on save */
  added: string[]
  onChange: (chosen: string[], added: string[]) => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const query = text.trim()
  const matches = query
    ? tags
        .filter((tag) => !chosen.includes(tag.id))
        .filter((tag) => tag.name.toLowerCase().includes(query.toLowerCase()))
        // Names that start with what was typed come first
        .sort(
          (a, b) =>
            Number(!a.name.toLowerCase().startsWith(query.toLowerCase())) -
              Number(!b.name.toLowerCase().startsWith(query.toLowerCase())) ||
            a.name.localeCompare(b.name),
        )
        .slice(0, 8)
    : []
  const taken = tags.some((tag) => same(tag.name, query)) || added.some((name) => same(name, query))
  const options: Option[] = [
    ...matches.map((tag) => ({ kind: 'tag' as const, tag })),
    ...(query && !taken ? [{ kind: 'new' as const, name: query.slice(0, 50) }] : []),
  ]
  const showing = open && options.length > 0

  function choose(option: Option) {
    if (option.kind === 'tag') onChange([...chosen, option.tag.id], added)
    else onChange(chosen, [...added, option.name])
    setText('')
    setActive(0)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && showing) {
      event.preventDefault()
      setActive((active + 1) % options.length)
    } else if (event.key === 'ArrowUp' && showing) {
      event.preventDefault()
      setActive((active - 1 + options.length) % options.length)
    } else if (event.key === 'Enter' && showing) {
      // Keeps the form from being sent while a tag is being chosen
      event.preventDefault()
      choose(options[Math.min(active, options.length - 1)]!)
    } else if (event.key === 'Escape' && showing) {
      event.preventDefault()
      setOpen(false)
    } else if (event.key === 'Backspace' && text === '') {
      if (added.length > 0) onChange(chosen, added.slice(0, -1))
      else if (chosen.length > 0) onChange(chosen.slice(0, -1), added)
    }
  }

  const removeButton = (name: string, onClick: () => void) => (
    <button
      type="button"
      aria-label={`Remove tag ${name}`}
      onClick={onClick}
      className="rounded-full p-0.5 hover:bg-black/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none dark:hover:bg-white/10"
    >
      <X aria-hidden className="size-3" />
    </button>
  )

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-input`} className="text-sm font-medium">
        Tags
      </label>
      <div className="relative">
        <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border border-input bg-card px-2 py-1 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
          {tags
            .filter((tag) => chosen.includes(tag.id))
            .map((tag) => (
              <Pill key={tag.id} item={tag} className="gap-1 pr-1">
                {tag.name}
                {removeButton(tag.name, () =>
                  onChange(
                    chosen.filter((other) => other !== tag.id),
                    added,
                  ),
                )}
              </Pill>
            ))}
          {added.map((name) => (
            <Pill key={name} item={{ id: name, name, color: 'blue' }} className="gap-1 pr-1">
              {name}
              <span className="font-normal opacity-70">(new)</span>
              {removeButton(name, () =>
                onChange(
                  chosen,
                  added.filter((other) => other !== name),
                ),
              )}
            </Pill>
          ))}
          <input
            id={`${id}-input`}
            role="combobox"
            aria-expanded={showing}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={showing ? `${id}-option-${active}` : undefined}
            autoComplete="off"
            placeholder={chosen.length + added.length === 0 ? 'Type to find or add a tag' : ''}
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setActive(0)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            className="h-7 min-w-24 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
        </div>
        {showing && (
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label="Tag suggestions"
            className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border bg-card p-1 shadow-lg"
          >
            {options.map((option, index) => (
              <li
                key={option.kind === 'tag' ? option.tag.id : 'new'}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === active}
                // Chooses before the field loses focus and closes the list
                onMouseDown={(event) => {
                  event.preventDefault()
                  choose(option)
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm',
                  index === active && 'bg-muted',
                )}
              >
                {option.kind === 'tag' ? (
                  <Pill item={option.tag} />
                ) : (
                  <>
                    <Plus aria-hidden className="size-4 text-muted-foreground" />
                    Create tag “{option.name}”
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
