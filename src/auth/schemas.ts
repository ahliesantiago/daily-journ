import { z } from 'zod'

// The database enforces the same limits on names and usernames
const name = z.string().trim().min(1, 'Enter a name').max(80, 'Use 80 characters or fewer')
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.-]{3,30}$/, 'Use 3 to 30 letters, numbers, dots, dashes or underscores')
const email = z.string().trim().pipe(z.email('Enter an email address'))
// Supabase applies its own minimum, set in the project's settings
const newPassword = z.string().min(1, 'Enter a password')
const currentPassword = z.string().min(1, 'Enter your current password')

const passwordsMatch = {
  check: (values: { password: string; confirmation: string }) =>
    values.password === values.confirmation,
  message: { path: ['confirmation'], message: "The passwords don't match" },
}

export const setupSchema = z
  .object({ name, username, email, password: newPassword, confirmation: z.string() })
  .refine(passwordsMatch.check, passwordsMatch.message)

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Enter your password'),
})

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmation: z.string() })
  .refine(passwordsMatch.check, passwordsMatch.message)

export const profileSchema = z.object({ name, username, currentPassword })

export const emailSchema = z.object({ email, currentPassword })

export const passwordSchema = z
  .object({ currentPassword, password: newPassword, confirmation: z.string() })
  .refine(passwordsMatch.check, passwordsMatch.message)
