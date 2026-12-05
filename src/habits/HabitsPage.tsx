import { Plus } from 'lucide-react'
import { useState } from 'react'
import { NewBlock } from '@/blocks/NewBlock'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Page } from '@/pages/Page'
import { habits } from '@/pages/pages'
import { AllHabits } from './AllHabits'
import { habitTypeOf } from './habit'
import { HabitsList } from './HabitsList'

const views = [
  { value: 'day', label: 'By day' },
  { value: 'all', label: 'All habits' },
] as const

export function HabitsPage() {
  const [view, setView] = useState<(typeof views)[number]['value']>('day')
  const [adding, setAdding] = useState(false)
  const { ready: lists, error } = useTemplateLists()

  return (
    <Page page={habits}>
      <div className="flex max-w-2xl flex-col gap-4">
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
          {!adding && (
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
        {lists && (view === 'day' ? <HabitsList lists={lists} /> : <AllHabits lists={lists} />)}
      </div>
    </Page>
  )
}
