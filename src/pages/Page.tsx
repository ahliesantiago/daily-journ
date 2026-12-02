import type { ReactNode } from 'react'
import type { PageInfo } from './pages'

export function Page({
  page,
  title = page.title,
  above,
  children,
}: {
  page: PageInfo
  /** Names the heading when a page has several parts */
  title?: string
  /** Shown before the heading, such as a link back */
  above?: ReactNode
  children?: ReactNode
}) {
  return (
    <>
      <title>{`${title} · Daily Journ`}</title>
      {above}
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {children ?? <p className="text-muted-foreground">Nothing here yet.</p>}
    </>
  )
}
