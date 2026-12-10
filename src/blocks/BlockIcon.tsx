import { createElement } from 'react'
import { cn } from '@/lib/utils'
import { iconOf } from '@/templates/icons'

/** A block's icon, set in its line of text before the title. Nothing when it has none */
export function BlockIcon({
  name,
  className,
}: {
  name: string | null | undefined
  className?: string
}) {
  const icon = iconOf(name)
  if (!icon) return null
  // One of the fixed icons, not a component made here
  return createElement(icon, {
    'aria-hidden': true,
    className: cn('mr-1 inline-block size-[1.1em] shrink-0 align-[-0.2em]', className),
  })
}
