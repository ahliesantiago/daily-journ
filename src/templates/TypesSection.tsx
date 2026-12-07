import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { types, type BlockType } from '@/data/templates'
import { EditorForm, Field } from './fields'
import { parse, useChange } from './helpers'
import { ItemRow } from './ItemRow'
import { Loaded } from './Loaded'
import { typeSchema, type TypeInput } from './schemas'

function Editor({
  initial,
  /** The names of the default types can't be changed, and neither can how they complete */
  nameLocked,
  submitLabel,
  onSave,
  onCancel,
}: {
  initial: TypeInput
  nameLocked?: boolean
  submitLabel: string
  onSave: (values: TypeInput) => Promise<void>
  onCancel?: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description)
  const [autoCompletes, setAutoCompletes] = useState(initial.autoCompletes)
  const id = useId()

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => onSave(parse(typeSchema, { name, description, autoCompletes }))}
    >
      <Field label="Name" htmlFor={`${id}-name`}>
        <Input
          id={`${id}-name`}
          value={name}
          disabled={nameLocked}
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <Field label="Description" htmlFor={`${id}-description`}>
        <textarea
          id={`${id}-description`}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        />
      </Field>
      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={autoCompletes}
            disabled={nameLocked}
            onChange={(event) => setAutoCompletes(event.target.checked)}
          />
          Completes by itself
        </label>
        <p className="text-xs text-muted-foreground">
          Blocks of this type count as completed once their schedule has passed, unless you cancel
          or postpone them, so they have no check mark. Choose this for things you attend, such as
          appointments. Leave it off for things you tick off yourself.
          {nameLocked && ' The default types keep how they complete.'}
        </p>
      </div>
    </EditorForm>
  )
}

export function TypesSection() {
  const query = useQuery({ queryKey: ['types'], queryFn: types.list })
  const create = useChange('types', types.create)
  const update = useChange('types', types.update)
  const remove = useChange('types', types.remove)
  const [added, setAdded] = useState(0)

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="text-muted-foreground">
        The default types can't be removed or renamed, but you can change what they mean. Events and
        Appointments complete by themselves once their schedule has passed.
      </p>
      <Loaded query={query}>
        {(items: BlockType[]) => (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <ItemRow
                key={item.id}
                label={item.name}
                onRemove={item.is_default ? undefined : () => remove(item.id)}
                edit={(close) => (
                  <Editor
                    initial={{
                      name: item.name,
                      description: item.description,
                      autoCompletes: Boolean(item.auto_completes),
                    }}
                    nameLocked={item.is_default}
                    submitLabel="Save"
                    onCancel={close}
                    onSave={async (values) => {
                      await update(
                        item.id,
                        item.is_default ? { description: values.description } : values,
                      )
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
                {item.description && (
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {item.auto_completes ? 'Completes by itself' : 'You mark it completed'}
                </p>
              </ItemRow>
            ))}
          </ul>
        )}
      </Loaded>
      <section aria-label="Add a type" className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add a type</h2>
        <Editor
          key={added}
          initial={{ name: '', description: '', autoCompletes: false }}
          submitLabel="Add type"
          onSave={async (values) => {
            await create(values)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}
