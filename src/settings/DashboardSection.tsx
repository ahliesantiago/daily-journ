import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { saveSettings, type MetricsView, type Settings } from '@/data/settings'

const views: { value: MetricsView; label: string }[] = [
  { value: 'carousel', label: 'One metric at a time' },
  { value: 'grid', label: 'A grid of icons' },
]

export function DashboardSection({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const [error, setError] = useState('')

  async function choose(metricsView: MetricsView) {
    setError('')
    // Shows the choice right away, and goes back if it can't be saved
    queryClient.setQueryData<Settings>(['settings'], { ...settings, metricsView })
    try {
      await saveSettings({ metricsView })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
    await queryClient.invalidateQueries({ queryKey: ['settings'] })
  }

  return (
    <section aria-labelledby="dashboard-heading" className="mt-8">
      <h2 id="dashboard-heading" className="mb-3 text-lg font-medium">
        Dashboard
      </h2>
      <fieldset className="flex max-w-sm flex-col gap-2 rounded-xl border bg-card p-4">
        <legend className="sr-only">Metrics panel starts as</legend>
        <p aria-hidden className="text-sm font-medium">
          Metrics panel starts as
        </p>
        {views.map(({ value, label }) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="metrics-view"
              checked={settings.metricsView === value}
              onChange={() => void choose(value)}
            />
            {label}
          </label>
        ))}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </fieldset>
    </section>
  )
}
