import { useTemplateLists } from '@/blocks/useTemplateLists'
import { DailyView } from '@/calendar/DailyView'

/** Today in hours, with everything the Daily calendar view does */
export function DayOverview({ day }: { day: string }) {
  const { ready: lists, error } = useTemplateLists()

  return (
    <section
      aria-label="Day overview"
      className="flex h-[calc(100dvh-12rem)] min-h-[34rem] min-w-0 flex-col"
    >
      {error && <p role="alert">{error.message}</p>}
      <DailyView day={day} lists={lists} overview />
    </section>
  )
}
