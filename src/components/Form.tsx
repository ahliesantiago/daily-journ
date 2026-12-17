import { LoaderCircle } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface Field<Name extends string = string> {
  name: Name
  label: string
  type?: 'text' | 'email' | 'password' | 'number'
  autoComplete?: string
  min?: number
  max?: number
  defaultValue?: string
  hint?: string
}

interface FormProps<Schema extends z.ZodType> {
  schema: Schema
  fields: Field<Extract<keyof z.input<Schema>, string>>[]
  submitLabel: string
  /** Return a message to show it and clear the password fields */
  onSubmit: (values: z.output<Schema>) => Promise<string | void>
}

export function Form<Schema extends z.ZodType>({
  schema,
  fields,
  submitLabel,
  onSubmit,
}: FormProps<Schema>) {
  const id = useId()
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string[]>>>({})
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setSuccess('')

    const parsed = schema.safeParse(Object.fromEntries(new FormData(form)))
    if (!parsed.success) {
      setFieldErrors(z.flattenError(parsed.error).fieldErrors)
      return
    }
    setFieldErrors({})

    setPending(true)
    try {
      const message = await onSubmit(parsed.data)
      if (message) {
        setSuccess(message)
        form.querySelectorAll<HTMLInputElement>('input[type=password]').forEach((input) => {
          input.value = ''
        })
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    } finally {
      setPending(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {fields.map(({ name, label, hint, ...input }) => {
        const inputId = `${id}-${name}`
        const message = fieldErrors[name]?.[0]
        const note = message ?? hint
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <label htmlFor={inputId} className="text-sm font-medium">
              {label}
            </label>
            <Input
              id={inputId}
              name={name}
              aria-invalid={message ? true : undefined}
              aria-describedby={note ? `${inputId}-note` : undefined}
              autoCapitalize="none"
              {...input}
            />
            {note && (
              <p
                id={`${inputId}-note`}
                className={message ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
              >
                {note}
              </p>
            )}
          </div>
        )
      })}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="text-sm font-medium text-primary">
          {success}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending && <LoaderCircle aria-hidden className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  )
}
