import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { importantPriorities } from '@/blocks/matrix'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { Form } from '@/components/Form'
import { saveSettings, type Settings } from '@/data/settings'
import { z } from 'zod'

const daysSchema = z.object({
  days: z
    .string()
    .trim()
    .min(1, 'Enter a number of days')
    .transform(Number)
    .pipe(
      z
        .number('Enter a number of days')
        .int('Use whole days')
        .min(0, 'Use 0 or more days')
        .max(60, 'Use 60 days or fewer'),
    ),
})

/** What the matrix counts as important and as urgent */
export function MatrixSection({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const { ready: lists } = useTemplateLists()
  const [error, setError] = useState('')

  async function change(changes: Partial<Settings>) {
    setError('')
    queryClient.setQueryData<Settings>(['settings'], { ...settings, ...changes })
    try {
      await saveSettings(changes)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
    await queryClient.invalidateQueries({ queryKey: ['settings'] })
  }

  const important = lists ? importantPriorities(lists.priorities, settings.matrixImportant) : null

  return (
    <section aria-labelledby="matrix-heading" className="mt-8">
      <h2 id="matrix-heading" className="mb-3 text-lg font-medium">
        Matrix
      </h2>
      <div className="flex max-w-sm flex-col gap-4 rounded-xl border bg-card p-4">
        {lists && important && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Counts as important</legend>
            {lists.priorities
              .filter((priority) => !priority.is_none)
              .sort((a, b) => a.position - b.position)
              .map((priority) => (
                <label key={priority.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={important.has(priority.id)}
                    onChange={(event) => {
                      const next = new Set(important)
                      if (event.target.checked) next.add(priority.id)
                      else next.delete(priority.id)
                      void change({ matrixImportant: [...next] })
                    }}
                  />
                  {priority.name}
                </label>
              ))}
          </fieldset>
        )}
        <Form
          // Starts over when the value changes on another device
          key={settings.matrixUrgentDays}
          schema={daysSchema}
          submitLabel="Save days"
          fields={[
            {
              name: 'days',
              label: 'Urgent when dated within (days)',
              type: 'number',
              min: 0,
              max: 60,
              defaultValue: String(settings.matrixUrgentDays),
              hint: 'Overdue blocks count as urgent too',
            },
          ]}
          onSubmit={async ({ days }) => {
            await saveSettings({ matrixUrgentDays: days })
            await queryClient.invalidateQueries({ queryKey: ['settings'] })
            return 'Saved'
          }}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}
