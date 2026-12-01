import { useState } from 'react'
import { Form } from '@/components/Form'
import { createAccount } from '@/data/account'
import { AuthLayout } from './AuthLayout'
import { setupSchema } from './schemas'

export function SetupPage() {
  const [confirmationEmail, setConfirmationEmail] = useState('')

  if (confirmationEmail) {
    return (
      <AuthLayout title="Check your email">
        <p>Open the link sent to {confirmationEmail} to finish setting up.</p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Set up your account">
      <Form
        schema={setupSchema}
        submitLabel="Create account"
        fields={[
          {
            name: 'name',
            label: 'Your name',
            autoComplete: 'nickname',
            hint: 'This can be an alias',
          },
          { name: 'username', label: 'Username', autoComplete: 'username' },
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
          {
            name: 'confirmation',
            label: 'Confirm password',
            type: 'password',
            autoComplete: 'new-password',
          },
        ]}
        onSubmit={async ({ name, username, email, password }) => {
          const result = await createAccount({ name, username, email, password })
          if (result.needsConfirmation) setConfirmationEmail(email)
        }}
      />
    </AuthLayout>
  )
}
