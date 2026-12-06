import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { PageInfo } from './pages'

export function Page({
  page,
  title = page.title,
  heading = title,
  above,
  compact,
  children,
}: {
  /** On larger screens, leaves the heading out of sight: the sidebar already names the page */
  compact?: boolean
  page: PageInfo
  /** Names the heading when a page has several parts */
  title?: string
  /** What the heading says, when that differs from the page's name */
  heading?: string
  /** Shown before the heading, such as a link back */
  above?: ReactNode
  children?: ReactNode
}) {
  return (
    // A compact page starts closer to the top
    <div className={cn(compact && 'md:-mt-4')}>
      <title>{`${title} · Daily Journ`}</title>
      {/* On phones the heading sits beside the menu button, to leave the page more height */}
      <div
        className={cn(
          'mb-3 flex min-h-9 flex-col justify-center pl-11 md:mb-6 md:min-h-0 md:pl-0',
          compact && 'md:sr-only',
        )}
      >
        {above}
        <h1 className="text-lg font-semibold md:text-2xl">{heading}</h1>
      </div>
      {children ?? <p className="text-muted-foreground">Nothing here yet.</p>}
    </div>
  )
}
