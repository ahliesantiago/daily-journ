import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Moving back and forward, and back to today */
export function ViewControls({
  unit,
  onPrevious,
  onNext,
  onToday,
  atToday,
}: {
  /** What previous and next move by, such as "month" */
  unit?: string
  onPrevious?: () => void
  onNext?: () => void
  onToday: () => void
  atToday: boolean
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
    </>
  )
}
