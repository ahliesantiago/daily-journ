import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { priorities, type Priority } from '@/data/templates'
import { EditorForm, Field } from './fields'
import { parse, useChange } from './helpers'
import { ItemRow } from './ItemRow'
import { Loaded } from './Loaded'
import { prioritySchema } from './schemas'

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
      onSubmit={() => onSave(parse(prioritySchema, { name }).name)}
    >
      <Field label="Name" htmlFor={id}>
        <Input id={id} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
    </EditorForm>
  )
}

export function PrioritiesSection() {
  const query = useQuery({ queryKey: ['priorities'], queryFn: priorities.list })
  const create = useChange('priorities', priorities.create)
  const rename = useChange('priorities', priorities.rename)
  const reorder = useChange('priorities', priorities.reorder)
  const remove = useChange('priorities', priorities.remove)
  const [added, setAdded] = useState(0)
  const [moveError, setMoveError] = useState('')

  async function move(items: Priority[], from: number, to: number) {
    const ids = items.map((item) => item.id)
    ;[ids[from], ids[to]] = [ids[to]!, ids[from]!]
    setMoveError('')
    try {
      await reorder(ids)
    } catch (caught) {
      setMoveError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="text-muted-foreground">
        Highest priority first. When blocks overlap on the calendar, the one higher in this list is
        the main block, on the left.
      </p>
      <Loaded query={query}>
        {(items) => (
          <ul className="flex flex-col gap-2">
            {items.map((item, index) => (
              <ItemRow
                key={item.id}
                label={item.name}
                onRemove={item.is_none ? undefined : () => remove(item.id)}
                extraActions={
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${item.name} up`}
                      disabled={index === 0}
                      onClick={() => move(items, index, index - 1)}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${item.name} down`}
                      disabled={index === items.length - 1}
                      onClick={() => move(items, index, index + 1)}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                  </>
                }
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
        )}
      </Loaded>
      {moveError && (
        <p role="alert" className="text-sm text-destructive">
          {moveError}
        </p>
      )}
      <section aria-label="Add a priority" className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add a priority</h2>
        <Editor
          key={added}
          initialName=""
          submitLabel="Add priority"
          onSave={async (name) => {
            // New priorities go last
            const position = (query.data?.at(-1)?.position ?? 0) + 1
            await create(name, position)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}
