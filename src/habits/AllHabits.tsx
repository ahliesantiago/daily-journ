import { useQuery } from '@tanstack/react-query'
import { BlockItems } from '@/blocks/BlockItems'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { toDay } from '@/calendar/dates'
import { blocks } from '@/data/blocks'
import { Loaded } from '@/templates/Loaded'
import { habitTypeOf } from './habit'
import { isReusable } from './versions'

/** Every habit that has been set up, whatever day it is for */
export function AllHabits({ lists }: { lists: TemplateLists }) {
  const habitType = habitTypeOf(lists.types)
  const today = toDay(new Date())
  const query = useQuery({
    queryKey: ['blocks', 'habits', today],
    queryFn: () => blocks.listByType(habitType!, today),
    enabled: habitType !== undefined,
  })

  return (
    <Loaded query={query}>
      {(found) => {
        // A habit changed along the way is listed once, as it is now
        const habits = found.filter((block) => isReusable(block) && !block.replaced_by)
        return habits.length === 0 ? (
          <p className="text-muted-foreground">No habits yet.</p>
        ) : (
          <BlockItems items={habits} lists={lists} label="All habits" habits />
        )
      }}
    </Loaded>
  )
}
