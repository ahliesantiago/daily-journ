import { Link } from 'react-router'
import { Form } from '@/components/Form'
import { signIn } from '@/data/account'
import { AuthLayout } from './AuthLayout'
import { loginSchema } from './schemas'

export function LoginPage() {
  return (
    <AuthLayout title="Sign in">
      <Form
        schema={loginSchema}
        submitLabel="Sign in"
        fields={[
          { name: 'identifier', label: 'Email or username', autoComplete: 'username' },
          {
            name: 'password',
            label: 'Password',
            type: 'password',
            autoComplete: 'current-password',
          },
        ]}
        onSubmit={({ identifier, password }) => signIn(identifier, password)}
      />
      <Link to="/forgot-password" className="mt-4 block text-sm text-primary hover:underline">
        Forgot password?
      </Link>
    </AuthLayout>
  )
}
