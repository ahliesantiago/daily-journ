import { useRef } from 'react'

/** How long a finger rests on something before it counts as a hold, in milliseconds */
const HOLD = 450
/** How far a finger can wander and still be holding, in pixels */
const WANDER = 8

/**
 * Press and hold with a finger, for things that have no drag of their own. Spread `props` on
 * the element. A hold also sends a click when the finger lifts: `ignoreClick` says to leave
 * that one alone
 */
export function useLongPress(onHold: () => void) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef({ x: 0, y: 0 })
  const fired = useRef(false)

  const stop = () => window.clearTimeout(timer.current)

  return {
    ignoreClick: () => fired.current,
    props: {
      onTouchStart: (event: React.TouchEvent) => {
        const touch = event.touches[0]
        if (!touch || event.touches.length > 1) return stop()
        start.current = { x: touch.clientX, y: touch.clientY }
        stop()
        timer.current = window.setTimeout(() => {
          fired.current = true
          // The click that follows the lifted finger comes straight after
          window.setTimeout(() => (fired.current = false), 600)
          onHold()
        }, HOLD)
      },
      onTouchMove: (event: React.TouchEvent) => {
        const touch = event.touches[0]
        if (
          touch &&
          Math.hypot(touch.clientX - start.current.x, touch.clientY - start.current.y) > WANDER
        ) {
          stop()
        }
      },
      onTouchEnd: stop,
      onTouchCancel: stop,
      // Holding on a phone can bring up a menu of its own
      onContextMenu: (event: React.MouseEvent) => {
        if (fired.current) event.preventDefault()
      },
    },
  }
}
