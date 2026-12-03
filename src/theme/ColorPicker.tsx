import { useId } from 'react'
import { cn } from '@/lib/utils'
import { themeColors, type ThemeColor } from './theme'

export function ColorPicker({
  value,
  onChange,
}: {
  value: ThemeColor
  onChange: (color: ThemeColor) => void
}) {
  const name = useId()

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Color</legend>
      <div className="flex flex-wrap gap-3">
        {themeColors.map((color) => (
          <label key={color.value} className="flex cursor-pointer flex-col items-center gap-1.5">
            <input
              type="radio"
              name={name}
              value={color.value}
              checked={value === color.value}
              onChange={() => onChange(color.value)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              style={{ backgroundColor: `oklch(0.52 0.18 ${color.hue})` }}
              className={cn(
                'size-9 rounded-full border-2 border-background ring-offset-2 ring-offset-background',
                'peer-checked:ring-2 peer-checked:ring-foreground',
                'peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50',
              )}
            />
            <span className="text-xs text-muted-foreground peer-checked:font-medium peer-checked:text-foreground">
              {color.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
