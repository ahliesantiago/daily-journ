import { Plus, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { nextId, type MetricOption } from '@/metrics/options'
import { colorNames, swatches, type ColorName } from './colors'

const colorName = (color: ColorName) => color[0]!.toUpperCase() + color.slice(1)

/** A square of the option's color, which opens the palette to choose another */
function ColorButton({
  label,
  color,
  onChange,
}: {
  label: string
  color: ColorName
  onChange: (color: ColorName) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        type="button"
        aria-label={`${label || 'Option'} color: ${colorName(color)}`}
        className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-card shadow-xs hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <span aria-hidden className={cn('size-5 rounded-full', swatches[color])} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          aria-label={`Choose a color for ${label || 'the option'}`}
          className="z-50 grid grid-cols-5 gap-1.5 rounded-lg border bg-card p-2 shadow-lg outline-none"
        >
          {colorNames.map((name) => (
            <button
              key={name}
              type="button"
              aria-label={colorName(name)}
              aria-pressed={name === color}
              onClick={() => {
                onChange(name)
                setOpen(false)
              }}
              className="flex size-8 items-center justify-center rounded-md hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-pressed:ring-2 aria-pressed:ring-primary"
            >
              <span aria-hidden className={cn('size-5 rounded-full', swatches[name])} />
            </button>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * A choice metric's options: a name and a color each. Removing one that was saved only marks it
 * removed, so days that chose it keep it. One added and removed before saving just goes
 */
export function OptionsEditor({
  options,
  saved,
  onChange,
}: {
  options: MetricOption[]
  /** The ids already saved, which are marked removed rather than dropped */
  saved: Set<number>
  onChange: (options: MetricOption[]) => void
}) {
  const change = (id: number, changes: Partial<MetricOption>) =>
    onChange(options.map((option) => (option.id === id ? { ...option, ...changes } : option)))
  const remove = (id: number) =>
    onChange(
      saved.has(id)
        ? options.map((option) => (option.id === id ? { ...option, removed: true } : option))
        : options.filter((option) => option.id !== id),
    )
  function add() {
    const used = new Set(options.filter((option) => !option.removed).map((item) => item.color))
    const color = colorNames.find((name) => !used.has(name) && name !== 'light') ?? 'gray'
    onChange([...options, { id: nextId(options), label: '', color }])
  }
  const shown = options.filter((option) => !option.removed)

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">Options</legend>
      <ul className="flex flex-col gap-2">
        {shown.map((option, index) => (
          <li key={option.id} className="flex items-center gap-2">
            <ColorButton
              label={option.label}
              color={option.color}
              onChange={(color) => change(option.id, { color })}
            />
            <Input
              aria-label={`Option ${index + 1} name`}
              value={option.label}
              maxLength={30}
              placeholder="Happy, calm, …"
              onChange={(event) => change(option.id, { label: event.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove ${option.label || `option ${index + 1}`}`}
              disabled={shown.length === 1}
              onClick={() => remove(option.id)}
            >
              <X aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={add}>
        <Plus aria-hidden />
        Add option
      </Button>
      {options.some((option) => option.removed && saved.has(option.id)) && (
        <p className="text-xs text-muted-foreground">
          Days that chose a removed option keep it, shown in gray.
        </p>
      )}
    </fieldset>
  )
}
