import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Group, GroupBy } from './grouping'

/** Buttons to put the groups in the order wanted. Priorities are ordered under Templates */
export function GroupOrder({
  by,
  groups,
  onChange,
}: {
  by: GroupBy
  /** Every group, even empty ones */
  groups: Group[]
  onChange: (ids: string[]) => void
}) {
  if (by === 'priority') {
    return (
      <p className="text-sm text-muted-foreground">
        Priorities are shown in the order set under Templates, highest first.
      </p>
    )
  }
  const movable = groups.filter((group) => group.key !== '__none')
  const move = (index: number, by: number) => {
    const ids = movable.map((group) => group.key)
    const [id] = ids.splice(index, 1)
    ids.splice(index + by, 0, id!)
    onChange(ids)
  }

  return (
    <ul aria-label="Order of groups" className="flex max-w-sm flex-col gap-1">
      {movable.map((group, index) => (
        <li key={group.key} className="flex items-center gap-2 rounded-md border bg-card px-3 py-1">
          <span className="min-w-0 flex-1 truncate text-sm">{group.label}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${group.label} up`}
            disabled={index === 0}
            onClick={() => move(index, -1)}
          >
            <ArrowUp aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${group.label} down`}
            disabled={index === movable.length - 1}
            onClick={() => move(index, 1)}
          >
            <ArrowDown aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  )
}
