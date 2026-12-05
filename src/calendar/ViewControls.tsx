import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Moving back and forward, back to today, and whether hidden blocks are shown */
export function ViewControls({
  unit,
  onPrevious,
  onNext,
  onToday,
  atToday,
  hiddenCount,
  showHidden,
  onShowHidden,
}: {
  /** What previous and next move by, such as "month" */
  unit?: string
  onPrevious?: () => void
  onNext?: () => void
  onToday: () => void
  atToday: boolean
  hiddenCount: number
  showHidden: boolean
  onShowHidden: (show: boolean) => void
}) {
  return (
    <>
      {onPrevious && onNext && (
        <>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Previous ${unit}`}
            onClick={onPrevious}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label={`Next ${unit}`} onClick={onNext}>
            <ChevronRight aria-hidden />
          </Button>
        </>
      )}
      <Button variant="outline" size="sm" disabled={atToday} onClick={onToday}>
        Today
      </Button>
      {(hiddenCount > 0 || showHidden) && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showHidden}
            onChange={(event) => onShowHidden(event.target.checked)}
          />
          Show hidden blocks ({hiddenCount})
        </label>
      )}
    </>
  )
}
