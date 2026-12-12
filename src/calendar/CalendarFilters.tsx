import { ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { defaultSettings } from '@/data/settings'
import { useChangeSettings, useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { swatches, type ColorName } from '@/templates/colors'
import { tabsOn, type StatusChoices } from './look'

/**
 * Tabs under the calendar that turn each category on and off, saved to the settings. An arrow at
 * the end opens the tabs that show or hide finished blocks for a while, starting from the settings
 */
export function CalendarFilters({
  lists,
  choices,
  onChoices,
  edge,
  style,
}: {
  lists: TemplateLists | undefined
  choices: StatusChoices
  onChoices: (choices: StatusChoices) => void
  /** Under the hours on a phone, reaching the edges as the hours do */
  edge?: boolean
  style?: CSSProperties
}) {
  const settings = useSettings().data ?? defaultSettings
  const { change, error } = useChangeSettings()
  const hidden = settings.hiddenCategoryIds
  const on = tabsOn(settings, choices)
  const [more, setMore] = useState(false)
  const row = useRef<HTMLDivElement>(null)

  // On a phone the row scrolls sideways, so the tabs just opened are brought into view
  useEffect(() => {
    const element = row.current
    if (more && element?.scrollTo) {
      element.scrollTo({ left: element.scrollWidth, behavior: 'smooth' })
    }
  }, [more])

  const toggle = (id: string) =>
    void change({
      hiddenCategoryIds: hidden.includes(id)
        ? hidden.filter((other) => other !== id)
        : [...hidden, id],
    })

  return (
    // Under the hours on a phone it joins the section above it, so they read as one strip
    <div style={style} className={cn('min-w-0', edge && 'max-md:-mx-3 max-md:-mt-1')}>
      <div
        ref={row}
        role="group"
        aria-label="Shown in the calendar"
        className={cn(
          'flex overflow-x-auto rounded-lg border bg-card',
          edge && 'max-md:rounded-none max-md:border-x-0 max-md:border-t-0',
        )}
      >
        {lists?.categories.map((category) => (
          <Tab
            key={category.id}
            label={category.name}
            on={!hidden.includes(category.id)}
            swatch={swatches[category.color as ColorName] ?? swatches.gray}
            onClick={() => toggle(category.id)}
          />
        ))}
        {more && (
          <>
            <Tab
              label="Completed"
              on={on.completed}
              swatch="bg-foreground/50"
              onClick={() => onChoices({ ...choices, completed: !on.completed })}
            />
            <Tab
              label="Skipped & cancelled"
              on={on.setAside}
              swatch="bg-foreground/30"
              onClick={() => onChoices({ ...choices, setAside: !on.setAside })}
            />
          </>
        )}
        <button
          type="button"
          aria-expanded={more}
          aria-label={more ? 'Hide finished block tabs' : 'Show finished block tabs'}
          title={more ? 'Hide finished block tabs' : 'Show finished block tabs'}
          onClick={() => setMore(!more)}
          className="flex w-10 shrink-0 items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ChevronRight
            aria-hidden
            className={cn('size-4 transition-transform', more && 'rotate-180')}
          />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

function Tab({
  label,
  on,
  swatch,
  onClick,
}: {
  label: string
  on: boolean
  swatch: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={label}
      onClick={onClick}
      className="flex max-w-40 min-w-20 flex-1 flex-col items-stretch gap-2 px-1 pt-2.5 pb-1.5 text-sm hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none md:pt-2"
    >
      <span className={cn('truncate', !on && 'text-muted-foreground line-through')}>{label}</span>
      <span
        aria-hidden
        className={cn('h-1.5 rounded-sm', on ? swatch : 'bg-muted ring-1 ring-border ring-inset')}
      />
    </button>
  )
}
