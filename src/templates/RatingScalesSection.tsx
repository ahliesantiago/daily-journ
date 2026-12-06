import { useQuery } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ratingScales } from '@/data/templates'
import { EditorForm, Field } from './fields'
import { parse, useChange } from './helpers'
import { ItemRow } from './ItemRow'
import { Loaded } from './Loaded'
import { scaleSchema, type ScaleInput } from './schemas'

function Editor({
  initial,
  submitLabel,
  onSave,
  onCancel,
}: {
  initial: ScaleInput
  submitLabel: string
  onSave: (values: ScaleInput) => Promise<void>
  onCancel?: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [steps, setSteps] = useState(initial.steps)
  const id = useId()

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => onSave(parse(scaleSchema, { name, steps }))}
    >
      <Field label="Name" htmlFor={`${id}-name`}>
        <Input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Steps, from worst to best</legend>
        {steps.map((step, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              aria-label={`Step ${index + 1}`}
              placeholder="An emoji or a word"
              value={step}
              onChange={(event) =>
                setSteps(steps.map((item, at) => (at === index ? event.target.value : item)))
              }
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove step ${index + 1}`}
              disabled={steps.length <= 2}
              onClick={() => setSteps(steps.filter((_, at) => at !== index))}
            >
              <X aria-hidden />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          disabled={steps.length >= 10}
          onClick={() => setSteps([...steps, ''])}
        >
          <Plus aria-hidden />
          Add step
        </Button>
      </fieldset>
    </EditorForm>
  )
}

export function RatingScalesSection() {
  const query = useQuery({ queryKey: ['rating_scales'], queryFn: ratingScales.list })
  const create = useChange('rating_scales', ratingScales.create)
  const update = useChange('rating_scales', ratingScales.update)
  const remove = useChange('rating_scales', ratingScales.remove)
  const [added, setAdded] = useState(0)

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="text-muted-foreground">
        The ways to rate how a block went. Choose one for each block. The default is used otherwise.
      </p>
      <Loaded query={query}>
        {(items) => (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <ItemRow
                key={item.id}
                label={item.name}
                onRemove={item.is_default ? undefined : () => remove(item.id)}
                edit={(close) => (
                  <Editor
                    initial={{ name: item.name, steps: item.steps }}
                    submitLabel="Save"
                    onCancel={close}
                    onSave={async (values) => {
                      await update(item.id, values)
                      close()
                    }}
                  />
                )}
              >
                <p className="font-medium">
                  {item.name}
                  {item.is_default && (
                    <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                      Default
                    </span>
                  )}
                </p>
                <p className="text-sm break-words text-muted-foreground">{item.steps.join('  ')}</p>
              </ItemRow>
            ))}
          </ul>
        )}
      </Loaded>
      <section aria-label="Add a scale" className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add a scale</h2>
        <Editor
          key={added}
          initial={{ name: '', steps: ['', '', ''] }}
          submitLabel="Add scale"
          onSave={async (values) => {
            await create(values)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}
