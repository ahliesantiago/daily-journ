import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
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

/** A list of names that can be added to, renamed and deleted */
export function NameListSection({
  table,
  api,
  noun,
  intro,
}: {
  table: string
  api: {
    list: () => Promise<{ id: string; name: string }[]>
    create: (name: string) => Promise<unknown>
    rename: (id: string, name: string) => Promise<unknown>
    remove: (id: string) => Promise<unknown>
  }
  noun: string
  intro: string
}) {
  const query = useQuery({ queryKey: [table], queryFn: api.list })
  const create = useChange(table, api.create)
  const rename = useChange(table, api.rename)
  const remove = useChange(table, api.remove)
  const [added, setAdded] = useState(0)

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="text-muted-foreground">{intro}</p>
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
      <section aria-label={`Add a ${noun}`} className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add a {noun}</h2>
        <Editor
          key={added}
          initialName=""
          submitLabel={`Add ${noun}`}
          onSave={async (name) => {
            await create(name)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}
