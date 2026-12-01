import { Monitor, Moon, Sun } from 'lucide-react'
import { AccountSection } from '@/auth/AccountSection'
import { Button } from '@/components/ui/button'
import type { ThemePreference } from '@/theme/theme'
import { useTheme } from '@/theme/useTheme'
import { Page } from './Page'
import { settings } from './pages'

const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

export function SettingsPage() {
  const { preference, setPreference } = useTheme()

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
      </section>
      <AccountSection />
    </Page>
  )
}
