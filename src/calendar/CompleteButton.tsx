import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The check mark for completing a block quickly. Pressing it again undoes it */
export function CompleteButton({
  title,
  done,
  onToggle,
  className,
}: {
  title: string
  done: boolean
  onToggle: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={`Complete “${title}”`}
      aria-pressed={done}
      onClick={(event) => {
        // Doesn't open the block, or start a new one on the hours behind it
        event.stopPropagation()
        onToggle()
      }}
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-full border border-current/40',
        'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        done ? 'bg-primary text-primary-foreground' : 'bg-background/60 text-foreground/40',
        className,
      )}
    >
      <Check aria-hidden className="size-3.5" />
    </button>
  )
}
