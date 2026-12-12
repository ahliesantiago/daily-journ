import type { CSSProperties } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { defaultSettings } from '@/data/settings'
import { useChangeSettings, useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { swatches, type ColorName } from '@/templates/colors'

/**
 * Tabs under the calendar that turn each category on and off, saved to the settings, and one
 * that shows the blocks the settings hide by their status, such as skipped ones
 */
export function CalendarFilters({
  lists,
  hiddenCount,
  showHidden,
  onShowHidden,
  style,
}: {
  lists: TemplateLists | undefined
  /** Blocks hidden by their status */
  hiddenCount: number
  showHidden: boolean
  onShowHidden: (show: boolean) => void
  style?: CSSProperties
}) {
  const settings = useSettings().data ?? defaultSettings
  const { change, error } = useChangeSettings()
  const hidden = settings.hiddenCategoryIds

  const toggle = (id: string) =>
    void change({
      hiddenCategoryIds: hidden.includes(id)
        ? hidden.filter((other) => other !== id)
        : [...hidden, id],
    })

  return (
    <div style={style} className="min-w-0">
      <div
        role="group"
        aria-label="Shown in the calendar"
        className="flex overflow-x-auto rounded-lg border bg-card"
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
        <Tab
          label={`Hidden (${hiddenCount})`}
          description="Blocks hidden by their status, such as skipped ones"
          on={showHidden}
          swatch="bg-foreground/50"
          onClick={() => onShowHidden(!showHidden)}
        />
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
  description,
  on,
  swatch,
  onClick,
}: {
  label: string
  description?: string
  on: boolean
  swatch: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={description ?? label}
      onClick={onClick}
      className="flex min-w-20 flex-1 flex-col items-stretch gap-1 px-2 pt-1.5 pb-1 text-sm hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className={cn('truncate', !on && 'text-muted-foreground line-through')}>{label}</span>
      <span
        aria-hidden
        className={cn('h-1.5 rounded-full', on ? swatch : 'bg-muted ring-1 ring-border ring-inset')}
      />
    </button>
  )
}
