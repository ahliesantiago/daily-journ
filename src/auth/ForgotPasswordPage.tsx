import { Link } from 'react-router'
import { Form } from '@/components/Form'
import { requestPasswordReset } from '@/data/account'
import { AuthLayout } from './AuthLayout'
import { forgotPasswordSchema } from './schemas'

export function ForgotPasswordPage() {
  return (
    <AuthLayout title="Forgot password">
      <Form
        schema={forgotPasswordSchema}
        submitLabel="Send reset link"
        fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'email' }]}
        onSubmit={async ({ email }) => {
          await requestPasswordReset(email)
          return 'If that address belongs to the account, a reset link is on its way'
        }}
      />
      <Link to="/" className="mt-4 block text-sm text-primary hover:underline">
        Back to sign in
      </Link>
    </AuthLayout>
  )
}
