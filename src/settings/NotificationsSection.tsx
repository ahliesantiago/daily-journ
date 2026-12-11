import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { Form } from '@/components/Form'
import { Button } from '@/components/ui/button'
import { saveSettings, type Settings } from '@/data/settings'
import { pushState, sendTest, turnOff, turnOn, type PushState } from '@/notifications/push'
import { replanReminders } from '@/notifications/replan'

/** The first device turned on needs the reminders planned for it */
async function turnOnAndPlan() {
  await turnOn()
  void replanReminders().catch(() => {})
}

const minutes = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(1, 'Enter a number of minutes')
    .transform(Number)
    .pipe(
      z
        .number('Enter a number of minutes')
        .int('Use whole minutes')
        .min(min, `Use at least ${min} ${min === 1 ? 'minute' : 'minutes'}`)
        .max(max, `Use ${max} minutes or fewer`),
    )

const timingSchema = z.object({ reminder: minutes(0, 1440), snooze: minutes(1, 240) })

/** Why notifications can't be turned on here, for the states that can't */
const reasons: Partial<Record<PushState, string>> = {
  install:
    'On iPhone and iPad, notifications work once Daily Journ is on the Home Screen. In Safari, tap Share, then Add to Home Screen, and turn them on from the app there.',
  unsupported: 'This browser can’t show notifications.',
  unconfigured: 'Notifications aren’t set up for this copy of the app yet.',
  blocked:
    'Notifications are blocked for Daily Journ. Allow them in the browser’s or device’s settings, then come back here.',
}

/** Notifications on this device, and when reminders come */
export function NotificationsSection({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient()
  const state = useQuery({ queryKey: ['push_devices', 'this device'], queryFn: pushState })
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function act(action: () => Promise<void>, done: string) {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await action()
      setNotice(done)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    } finally {
      setBusy(false)
      await queryClient.invalidateQueries({ queryKey: ['push_devices'] })
    }
  }

  const reason = state.data && reasons[state.data]
  const on = state.data === 'on'

  return (
    <section aria-labelledby="notifications-heading" className="mt-8">
      <h2 id="notifications-heading" className="mb-3 text-lg font-medium">
        Notifications
      </h2>
      <div className="flex max-w-sm flex-col gap-4 rounded-xl border bg-card p-4">
        {state.isPending && <p className="text-muted-foreground">Checking this device…</p>}
        {state.isError && <p role="alert">{state.error.message}</p>}
        {reason && <p className="text-sm text-muted-foreground">{reason}</p>}
        {(state.data === 'on' || state.data === 'off') && (
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={on}
                disabled={busy}
                onChange={(event) =>
                  void (event.target.checked
                    ? act(turnOnAndPlan, 'Notifications are on for this device')
                    : act(turnOff, 'Notifications are off for this device'))
                }
              />
              Notifications on this device
            </label>
            <p className="text-xs text-muted-foreground">
              Each phone, computer or browser is turned on separately. Signing out turns this one
              off.
            </p>
            {on && (
              <Button
                variant="outline"
                className="w-fit"
                disabled={busy}
                onClick={() => void act(sendTest, 'Test sent. It should arrive in a few seconds')}
              >
                Send a test
              </Button>
            )}
          </div>
        )}
        {notice && (
          <p role="status" className="text-sm">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Form
          // Starts over when the values change on another device
          key={`${settings.reminderMinutes}-${settings.snoozeMinutes}`}
          schema={timingSchema}
          submitLabel="Save reminder times"
          fields={[
            {
              name: 'reminder',
              label: 'Remind me before timed blocks (minutes)',
              type: 'number',
              min: 0,
              max: 1440,
              defaultValue: String(settings.reminderMinutes),
              hint: '0 reminds you as the block starts. Each block can change this or turn its reminder off',
            },
            {
              name: 'snooze',
              label: 'Snooze for (minutes)',
              type: 'number',
              min: 1,
              max: 240,
              defaultValue: String(settings.snoozeMinutes),
            },
          ]}
          onSubmit={async ({ reminder, snooze }) => {
            await saveSettings({ reminderMinutes: reminder, snoozeMinutes: snooze })
            await queryClient.invalidateQueries({ queryKey: ['settings'] })
            return 'Saved'
          }}
        />
      </div>
    </section>
  )
}
