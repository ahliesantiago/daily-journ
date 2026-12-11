import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { replanReminders } from './replan'

/** Waits this long after a change, so several changes in a row plan once */
const settle = 3000
/** Coming back to the app after this long plans again, as days have moved on */
const stale = 30 * 60_000

/**
 * Keeps the planned reminders in step with the blocks: when the app opens, when blocks or
 * settings change here or on another device, and when the app comes back after a while
 */
export function ReminderPlanner() {
  const queryClient = useQueryClient()
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    let again = false
    let last = 0

    async function run() {
      if (running) {
        again = true
        return
      }
      running = true
      last = Date.now()
      try {
        await replanReminders()
      } catch {
        // Tried again at the next change or visit
        last = 0
      } finally {
        running = false
        if (again) {
          again = false
          void run()
        }
      }
    }
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void run(), settle)
    }

    soon()
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'invalidate') return
      const [table] = event.query.queryKey
      if (table === 'blocks' || table === 'settings') soon()
    })
    function visible() {
      if (document.visibilityState === 'visible' && Date.now() - last > stale) soon()
    }
    document.addEventListener('visibilitychange', visible)
    return () => {
      clearTimeout(timer)
      unsubscribe()
      document.removeEventListener('visibilitychange', visible)
    }
  }, [queryClient])
  return null
}
