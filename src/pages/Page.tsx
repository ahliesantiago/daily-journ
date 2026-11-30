import type { ReactNode } from 'react'
import type { PageInfo } from './pages'

export function Page({ page, children }: { page: PageInfo; children?: ReactNode }) {
  return (
    <>
      <title>{`${page.title} · Daily Journ`}</title>
      <h1 className="mb-6 text-2xl font-semibold">{page.title}</h1>
      {children ?? <p className="text-muted-foreground">Nothing here yet.</p>}
    </>
  )
}
