import { useId, useState } from 'react'
import { Shapes } from 'lucide-react'
import { Popover } from 'radix-ui'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { iconGroups, icons, searchIcons, type IconName } from './icons'

const tile = cn(
  'flex size-9 items-center justify-center rounded-md border hover:bg-muted',
  'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
  'aria-pressed:ring-2 aria-pressed:ring-primary',
)

/**
 * Chooses an icon, or none. A button shows the chosen one,
 * and opens a panel of icons in groups, with a search
 */
export function IconPicker({
  value,
  onChange,
  legend = 'Icon',
  square,
}: {
  value: IconName | ''
  onChange: (value: IconName | '') => void
  legend?: string
  /** Only a square button with the icon, such as beside a title. Its name is read out */
  square?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const id = useId()
  const chosen = value ? icons[value] : null
  const found = new Set(searchIcons(search))

  function choose(next: IconName | '') {
    onChange(next)
    setOpen(false)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-legend`} className={cn('text-sm font-medium', square && 'sr-only')}>
        {legend}
      </span>
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setSearch('')
        }}
      >
        <Popover.Trigger
          type="button"
          aria-labelledby={`${id}-legend ${id}-value`}
          title={square ? `${legend}: ${chosen?.label ?? 'None'}` : undefined}
          className={cn(
            'flex h-9 items-center gap-2 rounded-md border bg-card text-sm shadow-xs hover:bg-muted',
            'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
            square ? 'w-9 justify-center' : 'w-fit px-3',
          )}
        >
          {chosen ? (
            <chosen.icon aria-hidden className="size-4" />
          ) : (
            square && <Shapes aria-hidden className="size-4 text-muted-foreground/60" />
          )}
          <span id={`${id}-value`} className={cn(square && 'sr-only')}>
            {chosen?.label ?? 'None'}
          </span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            aria-label={`Choose ${legend.toLowerCase()}`}
            className="z-50 flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[min(20rem,calc(100vw-1rem))] flex-col gap-2 rounded-lg border bg-card p-3 shadow-lg outline-none"
          >
            <Input
              aria-label="Search icons"
              placeholder="Search icons"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="flex flex-col gap-3 overflow-y-auto">
              {!search && (
                <button
                  type="button"
                  aria-pressed={!value}
                  onClick={() => choose('')}
                  className={cn(tile, 'w-fit px-3 text-xs')}
                >
                  No icon
                </button>
              )}
              {iconGroups.map((group) => {
                const names = (Object.keys(icons) as IconName[]).filter(
                  (name) => icons[name].group === group && found.has(name),
                )
                if (!names.length) return null
                return (
                  <section key={group} aria-label={group} className="flex flex-col gap-1.5">
                    <h3 className="text-xs font-medium text-muted-foreground">{group}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {names.map((name) => {
                        const { icon: Icon, label } = icons[name]
                        return (
                          <button
                            key={name}
                            type="button"
                            title={label}
                            aria-label={label}
                            aria-pressed={value === name}
                            onClick={() => choose(name)}
                            className={tile}
                          >
                            <Icon aria-hidden className="size-4" />
                          </button>
                        )
                      })}
                    </div>
                  </section>
                )
              })}
              {found.size === 0 && (
                <p className="text-sm text-muted-foreground">No icons match “{search}”.</p>
              )}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
