import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { presets, shiftAnchor, type Preset, type Range } from './range'

/** Week, month, year or all time, with arrows to move by that much and a way back to now */
export function RangeBar({
  preset,
  anchor,
  range,
  today,
  onChange,
}: {
  preset: Preset
  anchor: string
  range: Range
  today: string
  onChange: (changes: { range?: Preset; date?: string }) => void
}) {
  const current = range.first <= today && today <= range.last

  return (
    <>
      <div role="group" aria-label="Range" className="flex gap-1.5">
        {presets.map(({ value, label }) => (
          <Button
            key={value}
            size="sm"
            variant={preset === value ? 'secondary' : 'outline'}
            aria-pressed={preset === value}
            onClick={() => onChange({ range: value, date: today })}
          >
            {label}
          </Button>
        ))}
      </div>
      {preset !== 'all' && (
        <>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Earlier"
            onClick={() => onChange({ date: shiftAnchor(preset, anchor, -1) })}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Later"
            onClick={() => onChange({ date: shiftAnchor(preset, anchor, 1) })}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={current}
            onClick={() => onChange({ date: today })}
          >
            Now
          </Button>
        </>
      )}
      <span className="text-sm font-medium">{range.title}</span>
    </>
  )
}
