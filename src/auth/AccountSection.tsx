import { turnOff } from '@/notifications/push'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Form } from '@/components/Form'
import { Button } from '@/components/ui/button'
import {
  changeEmail,
  getProfile,
  requestPasswordReset,
  saveProfile,
  setPassword,
  signOut,
  verifyPassword,
} from '@/data/account'
import { clearDrafts } from '@/journal/drafts'
import { useSession } from './authContext'
import { emailSchema, passwordSchema, profileSchema } from './schemas'

const currentPasswordField = {
  name: 'currentPassword',
  label: 'Current password',
  type: 'password',
  autoComplete: 'current-password',
} as const

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4 text-card-foreground">
      <h3 className="mb-3 font-medium">{title}</h3>
      {children}
    </div>
  )
}

export function AccountSection() {
  const email = useSession().user.email ?? ''
  const queryClient = useQueryClient()
  const profile = useQuery({ queryKey: ['profiles'], queryFn: getProfile })
  const [notice, setNotice] = useState('')

  async function sendResetLink() {
    try {
      await requestPasswordReset(email)
      setNotice(`A reset link was sent to ${email}`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Something went wrong')
    }
  }

  return (
    <section aria-labelledby="account-heading" className="mt-8">
      <h2 id="account-heading" className="mb-3 text-lg font-medium">
        Account
      </h2>
      <div className="grid max-w-4xl items-start gap-4 lg:grid-cols-2">
        <Panel title="Name and username">
          {profile.isPending && <p className="text-muted-foreground">Loading…</p>}
          {profile.isError && <p role="alert">{profile.error.message}</p>}
          {profile.isSuccess && (
            <Form
              // Starts over when the details change on another device
              key={`${profile.data?.name} ${profile.data?.username}`}
              schema={profileSchema}
              submitLabel="Save name and username"
              fields={[
                {
                  name: 'name',
                  label: 'Your name',
                  autoComplete: 'nickname',
                  defaultValue: profile.data?.name,
                  hint: 'This can be an alias',
                },
                {
                  name: 'username',
                  label: 'Username',
                  autoComplete: 'username',
                  defaultValue: profile.data?.username,
                },
                currentPasswordField,
              ]}
              onSubmit={async ({ currentPassword, ...values }) => {
                await verifyPassword(email, currentPassword)
                await saveProfile(values)
                await queryClient.invalidateQueries({ queryKey: ['profiles'] })
              }}
            />
          )}
        </Panel>
        <Panel title="Email">
          <p className="mb-3 text-sm text-muted-foreground">Current email: {email}</p>
          <Form
            schema={emailSchema}
            submitLabel="Change email"
            fields={[
              { name: 'email', label: 'New email', type: 'email', autoComplete: 'email' },
              currentPasswordField,
            ]}
            onSubmit={async ({ email: newEmail, currentPassword }) => {
              await verifyPassword(email, currentPassword)
              await changeEmail(newEmail)
              return 'Check your email to confirm the change'
            }}
          />
        </Panel>
        <Panel title="Password">
          <Form
            schema={passwordSchema}
            submitLabel="Change password"
            fields={[
              currentPasswordField,
              {
                name: 'password',
                label: 'New password',
                type: 'password',
                autoComplete: 'new-password',
              },
              {
                name: 'confirmation',
                label: 'Confirm new password',
                type: 'password',
                autoComplete: 'new-password',
              },
            ]}
            onSubmit={async ({ currentPassword, password }) => {
              await verifyPassword(email, currentPassword)
              await setPassword(password)
              return 'Your password is changed'
            }}
          />
        </Panel>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void sendResetLink()}>
          Forgot your password? Email a reset link
        </Button>
        <Button
          variant="outline"
          onClick={async () => {
            clearDrafts()
            // A signed-out device gets no more notifications
            await turnOff().catch(() => {})
            await signOut()
          }}
        >
          Sign out
        </Button>
      </div>
      {notice && (
        <p role="status" className="mt-3 text-sm">
          {notice}
        </p>
      )}
    </section>
  )
}
