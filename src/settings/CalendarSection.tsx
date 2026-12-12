import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import {
  displayOptions,
  statusClass,
  statusLabels,
  type BlockStatus,
  type Display,
} from '@/blocks/statusStyles'
import { forgetCollapsed } from '@/calendar/collapsed'
import { type Settings, type WeekStart } from '@/data/settings'
import { categories } from '@/data/templates'
import { useChangeSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'

const rows: { status: BlockStatus; key: keyof Settings }[] = [
  { status: 'completed', key: 'completedDisplay' },
  { status: 'skipped', key: 'skippedDisplay' },
  { status: 'cancelled', key: 'cancelledDisplay' },
]

function Preview({ display, status }: { display: Display; status: BlockStatus }) {
  const classes = statusClass(display, status)
  if (classes === null) {
    return <span className="text-sm text-muted-foreground">Not shown in the Daily view</span>
  }
  return (
    <span className={cn('rounded-md border bg-primary/10 px-3 py-1.5 text-sm', classes)}>
      Sample block
    </span>
  )
}

export function CalendarSection({ settings }: { settings: Settings }) {
  const id = useId()
  const { change, error } = useChangeSettings()
  const categoryList = useQuery({ queryKey: ['categories'], queryFn: categories.list })
  const hidden = settings.hiddenCategoryIds

  return (
    <section aria-labelledby="calendar-heading" className="mt-8">
      <h2 id="calendar-heading" className="mb-1 text-lg font-medium">
        Calendar
      </h2>
      <p className="mb-3 max-w-2xl text-sm text-muted-foreground">
        How blocks look in the Daily view once they have a status. A hidden block isn't deleted: you
        can still find it on the Blocks page, under its status.
      </p>
      <div className="flex max-w-2xl flex-col gap-3 rounded-xl border bg-card p-4">
        {rows.map(({ status, key }) => (
          <div key={status} className="grid items-center gap-2 sm:grid-cols-[10rem_12rem_1fr]">
            <label htmlFor={`${id}-${status}`} className="text-sm font-medium">
              {statusLabels[status]} blocks
            </label>
            <select
              id={`${id}-${status}`}
              value={settings[key] as Display}
              onChange={(event) => void change({ [key]: event.target.value as Display })}
              className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
            >
              {displayOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <div aria-hidden>
              <Preview display={settings[key] as Display} status={status} />
            </div>
          </div>
        ))}
        <div className="grid items-center gap-2 border-t pt-3 sm:grid-cols-[10rem_12rem_1fr]">
          <label htmlFor={`${id}-week`} className="text-sm font-medium">
            Week starts on
          </label>
          <select
            id={`${id}-week`}
            value={settings.weekStartsOn}
            onChange={(event) => void change({ weekStartsOn: event.target.value as WeekStart })}
            className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
          >
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </select>
        </div>
        <div className="grid items-center gap-2 sm:grid-cols-[10rem_12rem_1fr]">
          <label htmlFor={`${id}-sub-blocks`} className="text-sm font-medium">
            Sub-blocks start
          </label>
          <select
            id={`${id}-sub-blocks`}
            value={settings.subblocksCollapsed ? 'collapsed' : 'expanded'}
            onChange={(event) => {
              // The new default applies to every parent, including ones opened by hand here
              forgetCollapsed()
              void change({ subblocksCollapsed: event.target.value === 'collapsed' })
            }}
            className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
          >
            <option value="collapsed">Collapsed</option>
            <option value="expanded">Expanded</option>
          </select>
        </div>
        <div
          role="group"
          aria-labelledby={`${id}-categories`}
          className="grid gap-2 border-t pt-3 sm:grid-cols-[10rem_1fr]"
        >
          <span id={`${id}-categories`} className="text-sm font-medium">
            Categories shown
          </span>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {categoryList.data?.map((category) => (
                <label key={category.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!hidden.includes(category.id)}
                    onChange={(event) =>
                      void change({
                        hiddenCategoryIds: event.target.checked
                          ? hidden.filter((other) => other !== category.id)
                          : [...hidden, category.id],
                      })
                    }
                  />
                  {category.name}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Blocks in categories that are off are left out of the calendar. A block shows if any
              of its categories is on. The tabs under the calendar change this too.
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}
