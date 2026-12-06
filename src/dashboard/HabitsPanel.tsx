import { Link } from 'react-router'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { HabitsList } from '@/habits/HabitsList'
import { habits } from '@/pages/pages'

/** Today's habits, for quick ticking */
export function HabitsPanel({ day }: { day: string }) {
  const { ready: lists, error } = useTemplateLists()

  return (
    <section aria-label="Today’s habits" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-medium">Habits</h2>
        <Link to={habits.path} className="text-sm text-primary hover:underline">
          All habits
        </Link>
      </div>
      {error && <p role="alert">{error.message}</p>}
      {lists && <HabitsList lists={lists} day={day} />}
    </section>
  )
}
