import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'

/** Shows a list once it has loaded, or says why it can't */
export function Loaded<Item>({
  query,
  children,
}: {
  query: UseQueryResult<Item[]>
  children: (items: Item[]) => ReactNode
}) {
  if (query.isPending) return <p className="text-muted-foreground">Loading…</p>
  if (query.isError) return <p role="alert">{query.error.message}</p>
  return <>{children(query.data)}</>
}
