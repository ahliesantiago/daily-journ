import { useState } from 'react'

// Which parents were opened or closed by hand, on this device
const storageKey = 'sub-blocks'

function read(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

function write(value: Record<string, boolean>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value))
  } catch {
    // Storage can be unavailable, so the choice lasts until the page is closed
  }
}

/** Forgets the parents opened or closed by hand, so a new default applies to all of them */
export const forgetCollapsed = () => write({})

export function useCollapsed(collapsedByDefault: boolean) {
  const [chosen, setChosen] = useState(read)
  const isCollapsed = (blockId: string) => chosen[blockId] ?? collapsedByDefault

  return {
    isCollapsed,
    toggle: (blockId: string) => {
      const next = { ...chosen, [blockId]: !isCollapsed(blockId) }
      write(next)
      setChosen(next)
    },
  }
}
