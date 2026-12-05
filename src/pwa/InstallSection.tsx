import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { install, useInstallState } from './install'

export function InstallSection() {
  const state = useInstallState()

  return (
    <section aria-labelledby="install-heading" className="mt-8">
      <h2 id="install-heading" className="mb-3 text-lg font-medium">
        Install app
      </h2>
      <div className="max-w-sm rounded-xl border bg-card p-4 text-sm">
        {state === 'installed' && <p>You're using the installed app.</p>}
        {state === 'offered' && (
          <>
            <p className="mb-3">Add Daily Journ to this device and open it like any other app.</p>
            <Button onClick={() => void install()}>
              <Download aria-hidden />
              Install
            </Button>
          </>
        )}
        {state === 'ios' && (
          <p>
            In Safari, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
          </p>
        )}
        {state === 'manual' && (
          <p>
            Look in your browser's menu for <strong>Install app</strong> or{' '}
            <strong>Add to Home Screen</strong>. It isn't there if the app is already installed, or
            if the browser can't install apps.
          </p>
        )}
      </div>
    </section>
  )
}
