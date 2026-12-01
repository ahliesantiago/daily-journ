import { useState } from 'react'
import { Link } from 'react-router'
import { Form } from '@/components/Form'
import { setPassword } from '@/data/account'
import { AuthLayout } from './AuthLayout'
import { resetPasswordSchema } from './schemas'

/** Where the emailed reset link leads. The link itself signs the user in */
export function ResetPasswordPage() {
  const [done, setDone] = useState(false)

  return (
    <div className="max-w-sm">
      <h1 className="mb-6 text-2xl font-semibold">Choose a new password</h1>
      {done ? (
        <p role="status">
          Your password is changed.{' '}
          <Link to="/" className="text-primary underline">
            Go to the Dashboard
          </Link>
        </p>
      ) : (
        <Form
          schema={resetPasswordSchema}
          submitLabel="Save password"
          fields={[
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
          onSubmit={async ({ password }) => {
            await setPassword(password)
            setDone(true)
          }}
        />
      )}
    </div>
  )
}

/** A reset link that didn't sign the user in */
export function ExpiredLinkPage() {
  return (
    <AuthLayout title="Link not valid">
      <p className="mb-4">This reset link has expired or was already used.</p>
      <Link to="/forgot-password" className="text-sm text-primary hover:underline">
        Send a new link
      </Link>
    </AuthLayout>
  )
}
