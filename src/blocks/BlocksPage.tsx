import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { blocks, type BlockFilter } from '@/data/blocks'
import { Page } from '@/pages/Page'
import { blocks as blocksPage } from '@/pages/pages'
import { Loaded } from '@/templates/Loaded'
import { BlockItems } from './BlockItems'
import { NewBlock } from './NewBlock'
import { useTemplateLists } from './useTemplateLists'

const filters: { value: BlockFilter; label: string }[] = [
  { value: 'latest', label: 'Latest' },
  { value: 'unscheduled', label: 'Unscheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

const emptyMessages: Record<BlockFilter, string> = {
  latest: 'No blocks yet.',
  unscheduled: 'No unscheduled blocks.',
  completed: 'No completed blocks.',
  cancelled: 'No cancelled blocks.',
}

export function BlocksPage() {
  const [filter, setFilter] = useState<BlockFilter>('latest')
  const [adding, setAdding] = useState(false)
  const query = useQuery({ queryKey: ['blocks', filter], queryFn: () => blocks.list(filter) })
  const { ready: lists, error: listsError } = useTemplateLists()

  return (
    <Page page={blocksPage}>
      <div className="flex max-w-2xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {filters.map(({ value, label }) => (
              <Button
                key={value}
                variant={filter === value ? 'default' : 'outline'}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {!adding && (
            <Button disabled={!lists} onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              New block
            </Button>
          )}
        </div>
        {listsError && <p role="alert">{listsError.message}</p>}
        {adding && lists && (
          <NewBlock title="block" lists={lists} onClose={() => setAdding(false)} />
        )}
        <Loaded query={query}>
          {(items) =>
            items.length === 0 ? (
              <p className="text-muted-foreground">{emptyMessages[filter]}</p>
            ) : (
              <BlockItems items={items} lists={lists} />
            )
          }
        </Loaded>
      </div>
    </Page>
  )
}
