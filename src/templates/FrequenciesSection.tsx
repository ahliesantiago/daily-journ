import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { frequencies } from '@/data/templates'
import { EditorForm, Field } from './fields'
import { parse, useChange } from './helpers'
import { ItemRow } from './ItemRow'
import { Loaded } from './Loaded'
import { nameSchema } from './schemas'

function Editor({
  initialName,
  submitLabel,
  onSave,
  onCancel,
}: {
  initialName: string
  submitLabel: string
  onSave: (name: string) => Promise<void>
  onCancel?: () => void
}) {
  const [name, setName] = useState(initialName)
  const id = useId()

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => onSave(parse(nameSchema, { name }).name)}
    >
      <Field label="Name" htmlFor={id}>
        <Input id={id} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
    </EditorForm>
  )
}

export function FrequenciesSection() {
  const query = useQuery({ queryKey: ['frequencies'], queryFn: frequencies.list })
  const create = useChange('frequencies', frequencies.create)
  const rename = useChange('frequencies', frequencies.rename)
  const remove = useChange('frequencies', frequencies.remove)
  const [added, setAdded] = useState(0)

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="text-muted-foreground">
        For blocks that repeat without a fixed schedule, such as “Occasionally”. A frequency that
        blocks use can't be deleted.
      </p>
      <Loaded query={query}>
        {(items) =>
          items.length === 0 ? (
            <p className="text-muted-foreground">Nothing here yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <ItemRow
                  key={item.id}
                  label={item.name}
                  onRemove={() => remove(item.id)}
                  edit={(close) => (
                    <Editor
                      initialName={item.name}
                      submitLabel="Save"
                      onCancel={close}
                      onSave={async (name) => {
                        await rename(item.id, name)
                        close()
                      }}
                    />
                  )}
                >
                  <p className="font-medium">{item.name}</p>
                </ItemRow>
              ))}
            </ul>
          )
        }
      </Loaded>
      <section aria-label="Add a frequency" className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add a frequency</h2>
        <Editor
          key={added}
          initialName=""
          submitLabel="Add frequency"
          onSave={async (name) => {
            await create(name)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}
