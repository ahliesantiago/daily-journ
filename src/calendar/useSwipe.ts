import { useEffect, useRef } from 'react'
import { swipeBlockedAt, swipeOf } from './swipe'

/**
 * Swiping sideways on touch screens, left for next and right for previous. The element
 * slides in from the matching side, unless the device asks for less motion
 */
export function useSwipe(onSwipe: (direction: -1 | 1) => void) {
  const element = useRef<HTMLDivElement>(null)
  const latest = useRef(onSwipe)
  useEffect(() => {
    latest.current = onSwipe
  })

  useEffect(() => {
    const target = element.current
    if (!target) return
    let start: {
      x: number
      y: number
      time: number
      onBlock: boolean
      waited: number | null
    } | null = null

    const down = (event: TouchEvent) => {
      const touch = event.touches[0]
      start =
        event.touches.length === 1 && touch && !swipeBlockedAt(event.target)
          ? {
              x: touch.clientX,
              y: touch.clientY,
              time: Date.now(),
              onBlock: !!(event.target as Element).closest('[data-testid=grid-block]'),
              waited: null,
            }
          : null
    }
    const move = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!start || start.waited !== null || !touch) return
      if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 8)
        start.waited = Date.now() - start.time
    }
    const up = (event: TouchEvent) => {
      const touch = event.changedTouches[0]
      const began = start
      start = null
      if (!began || !touch) return
      const direction = swipeOf(
        {
          dx: touch.clientX - began.x,
          dy: touch.clientY - began.y,
          duration: Date.now() - began.time,
          waited: began.waited,
        },
        began.onBlock,
      )
      if (!direction) return
      latest.current(direction)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        target.animate?.(
          [
            { transform: `translateX(${direction * 48}px)`, opacity: 0.3 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 200, easing: 'ease-out' },
        )
      }
    }
    const cancel = () => {
      start = null
    }

    target.addEventListener('touchstart', down, { passive: true })
    target.addEventListener('touchmove', move, { passive: true })
    target.addEventListener('touchend', up, { passive: true })
    target.addEventListener('touchcancel', cancel, { passive: true })
    return () => {
      target.removeEventListener('touchstart', down)
      target.removeEventListener('touchmove', move)
      target.removeEventListener('touchend', up)
      target.removeEventListener('touchcancel', cancel)
    }
  }, [])

  return element
}
