import { Check, ChevronDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'

interface Item {
  id: string
  name: string
  color: string
}

/** A colored name, as a block's categories and tags are shown */
export function Pill({
  item,
  className,
  children,
}: {
  item: Item
  className?: string
  /** In place of the name, such as the name with a button to remove it */
  children?: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        colorClass(item.color),
        className,
      )}
    >
      {children ?? item.name}
    </span>
  )
}

/**
 * Chooses several of a list, such as a block's categories. The button shows what is chosen and
 * opens the whole list, which stays open while choosing
 */
export function MultiSelect({
  label,
  items,
  chosen,
  onChange,
}: {
  label: string
  items: Item[]
  chosen: string[]
  onChange: (chosen: string[]) => void
}) {
  const id = useId()
  const picked = items.filter((item) => chosen.includes(item.id))
  if (items.length === 0) return null

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <Popover.Root>
        <Popover.Trigger
          type="button"
          aria-labelledby={`${id}-label ${id}-value`}
          className={cn(
            'flex min-h-9 w-full items-center gap-2 rounded-md border border-input bg-card px-2 py-1 text-left text-sm shadow-xs hover:bg-muted',
            'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
          )}
        >
          <span id={`${id}-value`} className="flex min-w-0 flex-1 flex-wrap gap-1">
            {picked.length === 0 ? (
              <span className="px-1 text-muted-foreground">None</span>
            ) : (
              picked.map((item) => <Pill key={item.id} item={item} />)
            )}
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            aria-label={`Choose ${label.toLowerCase()}`}
            className="z-50 flex max-h-[min(20rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] min-w-48 flex-col overflow-y-auto rounded-lg border bg-card p-1 shadow-lg outline-none"
          >
            {items.map((item) => {
              const on = chosen.includes(item.id)
              return (
                <label
                  key={item.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      onChange(
                        on ? chosen.filter((other) => other !== item.id) : [...chosen, item.id],
                      )
                    }
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-4 shrink-0 items-center justify-center rounded border',
                      on && 'border-primary bg-primary text-primary-foreground',
                    )}
                  >
                    {on && <Check className="size-3" />}
                  </span>
                  <Pill item={item} />
                </label>
              )
            })}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
