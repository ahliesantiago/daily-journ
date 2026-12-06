import { useEffect, useState, type RefObject } from 'react'

/** How wide an element is, kept up to date */
export function useWidth(ref: RefObject<HTMLElement | null>, fallback = 320) {
  const [width, setWidth] = useState(fallback)

  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return width
}
