import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { categories, tags, type Category, type Tag } from '@/data/templates'
import { cn } from '@/lib/utils'
import { colorClass, colorNames, type ColorName } from './colors'
import { ChoiceGroup, EditorForm, Field } from './fields'
import { parse, useChange } from './helpers'
import { ItemRow } from './ItemRow'
import { Loaded } from './Loaded'
import { coloredSchema, type ColoredInput } from './schemas'

interface Api<Item> {
  list: () => Promise<Item[]>
  create: (values: ColoredInput) => Promise<unknown>
  update: (id: string, values: ColoredInput) => Promise<unknown>
  remove: (id: string) => Promise<unknown>
}

function Editor({
  initial,
  submitLabel,
  onSave,
  onCancel,
}: {
  initial: { name: string; color: ColorName }
  submitLabel: string
  onSave: (values: ColoredInput) => Promise<void>
  onCancel?: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [color, setColor] = useState(initial.color)
  const nameId = useId()

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => onSave(parse(coloredSchema, { name, color }))}
    >
      <Field label="Name" htmlFor={nameId}>
        <Input id={nameId} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <ChoiceGroup
        legend="Color"
        value={color}
        onChange={setColor}
        options={colorNames.map((value) => ({
          value,
          label: value[0]!.toUpperCase() + value.slice(1),
          className: colorClass(value),
        }))}
      />
    </EditorForm>
  )
}

/** Tags and categories are alike: a name and a color */
function ColoredSection<Item extends Tag | Category>({
  table,
  noun,
  api,
}: {
  table: 'tags' | 'categories'
  noun: string
  api: Api<Item>
}) {
  const query = useQuery({ queryKey: [table], queryFn: api.list })
  const create = useChange(table, api.create)
  const update = useChange(table, api.update)
  const remove = useChange(table, api.remove)
  // Starts the add form over after each save
  const [added, setAdded] = useState(0)

  return (
    <div className="flex max-w-2xl flex-col gap-6">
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
                      initial={{ name: item.name, color: item.color as ColorName }}
                      submitLabel="Save"
                      onCancel={close}
                      onSave={async (values) => {
                        await update(item.id, values)
                        close()
                      }}
                    />
                  )}
                >
                  <span
                    className={cn(
                      'inline-block rounded-full px-3 py-0.5 text-sm font-medium',
                      colorClass(item.color),
                    )}
                  >
                    {item.name}
                  </span>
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
          initial={{ name: '', color: 'blue' }}
          submitLabel={`Add ${noun}`}
          onSave={async (values) => {
            await create(values)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}

export function TagsSection() {
  return <ColoredSection table="tags" noun="tag" api={tags} />
}

export function CategoriesSection() {
  return <ColoredSection table="categories" noun="category" api={categories} />
}
