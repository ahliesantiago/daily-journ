/** Where a finger touched down and where it lifted, with the time between */
export interface Gesture {
  dx: number
  dy: number
  /** Milliseconds from touching down to lifting */
  duration: number
  /** Milliseconds from touching down until it first moved noticeably, if it did */
  waited: number | null
}

const MIN_DISTANCE = 60
const MAX_DURATION = 900
/** Press and hold this long on a block, then move, and it is a drag */
const HOLD = 250

/**
 * Which way a gesture goes: 1 for the next day (a swipe left), -1 for the previous one
 * (a swipe right), or 0 when it is not a swipe. Mostly vertical movement is scrolling, and a
 * press-and-hold on a block that then moves is dragging it
 */
export function swipeOf(gesture: Gesture, onBlock: boolean): -1 | 0 | 1 {
  const { dx, dy, duration, waited } = gesture
  if (Math.abs(dx) < MIN_DISTANCE) return 0
  if (Math.abs(dx) < Math.abs(dy) * 2) return 0
  if (duration > MAX_DURATION) return 0
  if (onBlock && waited !== null && waited >= HOLD) return 0
  return dx < 0 ? 1 : -1
}

/** Things a swipe must leave alone: fields, open dialogs, resize handles, sideways scrollers */
export function swipeBlockedAt(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true
  if (target.closest('input, select, textarea, [role=dialog], [role=slider], [data-no-swipe]'))
    return true
  if (target.closest('button[aria-label^="Resize"]')) return true
  for (let el: Element | null = target; el; el = el.parentElement) {
    const { overflowX } = getComputedStyle(el)
    if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth)
      return true
  }
  return false
}
