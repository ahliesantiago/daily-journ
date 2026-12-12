import { useQuery } from '@tanstack/react-query'
import { SquareArrowDownRightEnter, Star } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { saveSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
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
  isDefault,
}: {
  initial: { name: string; color: ColorName }
  submitLabel: string
  /** `makeDefault` is true when the item should become the default for new blocks */
  onSave: (values: ColoredInput, makeDefault: boolean) => Promise<void>
  onCancel?: () => void
  /** For a category: whether it is the default now. Left out for tags */
  isDefault?: boolean
}) {
  const [name, setName] = useState(initial.name)
  const [color, setColor] = useState(initial.color)
  const [makeDefault, setMakeDefault] = useState(isDefault ?? false)
  const nameId = useId()
  const defaultId = useId()

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => onSave(parse(coloredSchema, { name, color }), makeDefault && !isDefault)}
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
      {isDefault !== undefined && (
        <div className="flex flex-col gap-1">
          <label htmlFor={defaultId} className="flex items-center gap-2 text-sm">
            <input
              id={defaultId}
              type="checkbox"
              checked={makeDefault}
              // The default stays until another category takes its place
              disabled={isDefault}
              onChange={(event) => setMakeDefault(event.target.checked)}
            />
            Default for new blocks
          </label>
          {isDefault && (
            <p className="text-xs text-muted-foreground">
              To change it, make another category the default.
            </p>
          )}
        </div>
      )}
    </EditorForm>
  )
}

/** Tags and categories are alike: a name and a color */
function ColoredSection<Item extends Tag | Category>({
  table,
  noun,
  api,
  defaults,
}: {
  table: 'tags' | 'categories'
  noun: string
  api: Api<Item>
  /** For categories: the one new blocks start in, and a way to choose another */
  defaults?: { id: string | null; choose: (id: string) => Promise<unknown> }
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
              {items.map((item) => {
                const isDefault = defaults?.id === item.id
                return (
                  <ItemRow
                    key={item.id}
                    label={item.name}
                    // The default can't go until another takes its place
                    onRemove={isDefault ? undefined : () => remove(item.id)}
                    inPlaceOfRemove={
                      isDefault && (
                        <span
                          role="img"
                          aria-label="Default for new blocks"
                          title="Default for new blocks"
                          className="flex size-8 items-center justify-center"
                        >
                          <Star aria-hidden className="size-4" />
                        </span>
                      )
                    }
                    extraActions={
                      <Button variant="ghost" size="icon-sm" asChild>
                        <Link
                          to={`/blocks?${table === 'tags' ? 'tag' : 'category'}=${item.id}`}
                          aria-label={`View blocks in ${item.name}`}
                        >
                          <SquareArrowDownRightEnter aria-hidden />
                        </Link>
                      </Button>
                    }
                    edit={(close) => (
                      <Editor
                        initial={{ name: item.name, color: item.color as ColorName }}
                        submitLabel="Save"
                        onCancel={close}
                        isDefault={defaults ? isDefault : undefined}
                        onSave={async (values, makeDefault) => {
                          await update(item.id, values)
                          if (makeDefault) await defaults?.choose(item.id)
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
                )
              })}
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
  const settings = useSettings()
  const choose = useChange('settings', (id: string) => saveSettings({ defaultCategoryId: id }))
  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-2xl text-sm text-muted-foreground">
        Every block has at least one category. New blocks start in the default one, which can't be
        deleted until another is made the default. Edit a category to make it the default.
      </p>
      <ColoredSection
        table="categories"
        noun="category"
        api={categories}
        defaults={{ id: settings.data?.defaultCategoryId ?? null, choose }}
      />
    </div>
  )
}
