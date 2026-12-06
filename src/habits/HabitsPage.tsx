import { Plus } from 'lucide-react'
import { useState } from 'react'
import { NewBlock } from '@/blocks/NewBlock'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Page } from '@/pages/Page'
import { habits } from '@/pages/pages'
import { AllHabits } from './AllHabits'
import { habitTypeOf } from './habit'
import { HabitStatistics } from './HabitStatistics'
import { HabitsList } from './HabitsList'

const views = [
  { value: 'day', label: 'By day' },
  { value: 'all', label: 'All habits' },
  { value: 'statistics', label: 'Statistics' },
] as const

export function HabitsPage() {
  const [view, setView] = useState<(typeof views)[number]['value']>('day')
  const [adding, setAdding] = useState(false)
  const { ready: lists, error } = useTemplateLists()

  return (
    <Page page={habits}>
      <div className={cn('flex flex-col gap-4', view === 'statistics' ? 'max-w-5xl' : 'max-w-2xl')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Show" className="flex gap-2">
            {views.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant={view === value ? 'default' : 'outline'}
                aria-pressed={view === value}
                onClick={() => setView(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {!adding && view !== 'statistics' && (
            <Button size="sm" disabled={!lists} onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              New habit
            </Button>
          )}
        </div>
        {error && <p role="alert">{error.message}</p>}
        {!lists && !error && <p className="text-muted-foreground">Loading…</p>}
        {adding && lists && (
          <NewBlock
            title="habit"
            typeId={habitTypeOf(lists.types)}
            lists={lists}
            onClose={() => setAdding(false)}
          />
        )}
        {view === 'statistics' && <HabitStatistics />}
        {lists && view === 'day' && <HabitsList lists={lists} />}
        {lists && view === 'all' && <AllHabits lists={lists} />}
      </div>
    </Page>
  )
}
