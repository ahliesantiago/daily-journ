/**
 * How many requests to the database are on their way. The progress bar at the top of the
 * screen watches it, so any load or save shows, wherever in the app it starts
 */
let waiting = 0
const listeners = new Set<() => void>()

function change(by: number) {
  waiting += by
  for (const listener of listeners) listener()
}

export const activity = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
  /** Requests still waiting for an answer */
  count: () => waiting,
}

/** `fetch`, counted while its answer is on the way */
export const countedFetch: typeof fetch = async (...args) => {
  change(1)
  try {
    return await fetch(...args)
  } finally {
    change(-1)
  }
}
