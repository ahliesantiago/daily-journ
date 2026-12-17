import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'

/**
 * Shows a list once it has loaded, or says why it can't. A list kept on screen while another
 * loads in its place is faded until the new one arrives
 */
export function Loaded<Item>({
  query,
  children,
}: {
  query: UseQueryResult<Item[]>
  children: (items: Item[]) => ReactNode
}) {
  if (query.isPending) return <p className="text-muted-foreground">Loading…</p>
  if (query.isError) return <p role="alert">{query.error.message}</p>
  if (query.isPlaceholderData) {
    return (
      <div aria-busy className="opacity-60 transition-opacity">
        {children(query.data)}
      </div>
    )
  }
  return <>{children(query.data)}</>
}
