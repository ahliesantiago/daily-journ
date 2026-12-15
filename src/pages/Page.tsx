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
      {/*
        On phones the heading sits beside the menu button, to leave the page more height. The
        two stay at the top as the page scrolls, over the page's own top padding
      */}
      <div
        className={cn(
          'mb-1 flex min-h-9 flex-col justify-center md:mb-6 md:min-h-0 md:pl-0',
          'max-md:sticky max-md:top-0 max-md:z-30 max-md:-mx-3 max-md:-mt-[max(0.75rem,env(safe-area-inset-top))] max-md:bg-background max-md:pt-[max(0.75rem,env(safe-area-inset-top))] max-md:pr-3 max-md:pb-2 max-md:pl-14',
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
