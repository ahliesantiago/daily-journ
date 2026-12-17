import { useEffect, useState, useSyncExternalStore } from 'react'
import { activity } from '@/data/activity'
import { cn } from '@/lib/utils'

/** How long a request runs before the bar shows, so quick ones don't flash it */
const showAfter = 250
/** How long the bar stays once all are done, so back-to-back requests read as one */
const hideAfter = 200

/** A thin moving bar across the top of the screen while the app loads or saves anything */
export function ActivityBar() {
  const busy = useSyncExternalStore(activity.subscribe, () => activity.count() > 0)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setShown(busy), busy ? showAfter : hideAfter)
    return () => clearTimeout(timer)
  }, [busy])

  return (
    <div
      role="progressbar"
      aria-label="Loading"
      aria-hidden={!shown}
      className={cn(
        'pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-[60] h-0.5 overflow-hidden transition-opacity duration-200',
        shown ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div className="activity-bar h-full w-1/3 rounded-full bg-primary" />
    </div>
  )
}
