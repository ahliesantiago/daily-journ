import { Monitor, Moon, Sun } from 'lucide-react'
import { AccountSection } from '@/auth/AccountSection'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { Form } from '@/components/Form'
import { Button } from '@/components/ui/button'
import { saveSettings, type Settings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { InstallSection } from '@/pwa/InstallSection'
import { CalendarSection } from '@/settings/CalendarSection'
import { DashboardSection } from '@/settings/DashboardSection'
import { MatrixSection } from '@/settings/MatrixSection'
import { NotificationsSection } from '@/settings/NotificationsSection'
import { ColorPicker } from '@/theme/ColorPicker'
import type { ThemeColor, ThemePreference } from '@/theme/theme'
import { useTheme } from '@/theme/useTheme'
import { Page } from './Page'
import { settings } from './pages'

const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

const durationSchema = z.object({
  minutes: z
    .string()
    .trim()
    .min(1, 'Enter a number of minutes')
    .transform(Number)
    .pipe(
      z
        .number('Enter a number of minutes')
        .int('Use whole minutes')
        .min(5, 'Use at least 5 minutes')
        .max(1440, 'Use 1440 minutes (24 hours) or fewer'),
    ),
})

export function SettingsPage() {
  const { preference, setPreference, color, setColor } = useTheme()
  const savedSettings = useSettings()
  const queryClient = useQueryClient()
  const [colorError, setColorError] = useState('')

  async function pickColor(next: ThemeColor) {
    setColorError('')
    setColor(next)
    // Shows the choice in the settings right away. The color syncs from them
    queryClient.setQueryData<Settings>(['settings'], (old) => old && { ...old, themeColor: next })
    try {
      await saveSettings({ themeColor: next })
    } catch (caught) {
      setColorError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
    await queryClient.invalidateQueries({ queryKey: ['settings'] })
  }

  return (
    <Page page={settings}>
      <section aria-labelledby="appearance-heading">
        <h2 id="appearance-heading" className="mb-3 text-lg font-medium">
          Appearance
        </h2>
        <div role="group" aria-labelledby="appearance-heading" className="flex flex-wrap gap-2">
          {options.map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              variant={preference === value ? 'default' : 'outline'}
              aria-pressed={preference === value}
              onClick={() => setPreference(value)}
            >
              <Icon aria-hidden />
              {label}
            </Button>
          ))}
        </div>
        <div className="mt-5">
          {savedSettings.isSuccess && <ColorPicker value={color} onChange={pickColor} />}
          {colorError && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {colorError}
            </p>
          )}
        </div>
      </section>
      {savedSettings.isSuccess && <CalendarSection settings={savedSettings.data} />}
      {savedSettings.isSuccess && <DashboardSection settings={savedSettings.data} />}
      {savedSettings.isSuccess && <MatrixSection settings={savedSettings.data} />}
      {savedSettings.isSuccess && <NotificationsSection settings={savedSettings.data} />}
      <section aria-labelledby="blocks-heading" className="mt-8">
        <h2 id="blocks-heading" className="mb-3 text-lg font-medium">
          Blocks
        </h2>
        <div className="max-w-sm rounded-xl border bg-card p-4">
          {savedSettings.isPending && <p className="text-muted-foreground">Loading…</p>}
          {savedSettings.isError && <p role="alert">{savedSettings.error.message}</p>}
          {savedSettings.isSuccess && (
            <Form
              // Starts over when the value changes on another device
              key={savedSettings.data.defaultDurationMinutes}
              schema={durationSchema}
              submitLabel="Save"
              fields={[
                {
                  name: 'minutes',
                  label: 'Default block duration (minutes)',
                  type: 'number',
                  min: 5,
                  max: 1440,
                  defaultValue: String(savedSettings.data.defaultDurationMinutes),
                  hint: "Fills in a block's end when you set its start. You can still change it for each block",
                },
              ]}
              onSubmit={async ({ minutes }) => {
                await saveSettings({ defaultDurationMinutes: minutes })
                await queryClient.invalidateQueries({ queryKey: ['settings'] })
                return 'Saved'
              }}
            />
          )}
        </div>
      </section>
      <InstallSection />
      <AccountSection />
    </Page>
  )
}
