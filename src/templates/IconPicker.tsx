import { useId, useState } from 'react'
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
}: {
  value: IconName | ''
  onChange: (value: IconName | '') => void
  legend?: string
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
      <span id={`${id}-legend`} className="text-sm font-medium">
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
          className={cn(
            'flex h-9 w-fit items-center gap-2 rounded-md border bg-card px-3 text-sm shadow-xs hover:bg-muted',
            'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
          )}
        >
          {chosen && <chosen.icon aria-hidden className="size-4" />}
          <span id={`${id}-value`}>{chosen?.label ?? 'None'}</span>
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
