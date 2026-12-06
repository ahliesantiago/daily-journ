import { useState, type ReactNode } from 'react'

interface Tip {
  x: number
  y: number
  content: ReactNode
}

/** A tooltip that follows a mark, for charts. It shows on hover and on keyboard focus */
export function useTip() {
  const [tip, setTip] = useState<Tip | null>(null)

  return {
    /**
     * For a mark: shows `content` above a point, in the chart's own pixels. `x` can be a
     * function, for a chart that scrolls: it is asked when the tooltip shows
     */
    on: (x: number | (() => number), y: number, content: ReactNode) => {
      const show = () => setTip({ x: typeof x === 'function' ? x() : x, y, content })
      return {
        onPointerEnter: show,
        onPointerMove: show,
        onPointerLeave: () => setTip(null),
        onFocus: show,
        onBlur: () => setTip(null),
      }
    },
    clear: () => setTip(null),
    box: tip && (
      <div
        role="tooltip"
        style={{ left: tip.x, top: tip.y }}
        className="pointer-events-none absolute z-10 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
      >
        {tip.content}
      </div>
    ),
  }
}
