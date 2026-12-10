import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ListChecks } from 'lucide-react'
import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { formatTime } from '@/blocks/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks } from '@/data/blocks'
import { focusGroups, schedules, type FocusGroup, type ScheduleTemplate } from '@/data/schedules'
import { EditorForm, Field } from '@/templates/fields'
import { parse, useChange } from '@/templates/helpers'
import { ItemRow } from '@/templates/ItemRow'
import { Loaded } from '@/templates/Loaded'
import { inOrder } from './apply'
import { EntryForm } from './EntryForm'
import { byGroup } from './groups'
import { templateSchema } from './schemas'
import { BlockIcon } from '@/blocks/BlockIcon'

function TemplateForm({
  template,
  groups,
  submitLabel,
  onSave,
  onCancel,
}: {
  template?: ScheduleTemplate
  groups: FocusGroup[]
  submitLabel: string
  onSave: (values: ReturnType<typeof templateSchema.parse>) => Promise<void>
  onCancel?: () => void
}) {
  const id = useId()
  const [name, setName] = useState(template?.name ?? '')
  const [description, setDescription] = useState(template?.description ?? '')
  const [group, setGroup] = useState(template?.group_id ?? '')

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() => onSave(parse(templateSchema, { name, description, group_id: group }))}
    >
      <Field label="Name" htmlFor={`${id}-name`}>
        <Input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Focus or mood" htmlFor={`${id}-group`}>
        <select
          id={`${id}-group`}
          value={group}
          onChange={(event) => setGroup(event.target.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        >
          <option value="">No group</option>
          {groups.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Description" htmlFor={`${id}-description`}>
        <Input
          id={`${id}-description`}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
    </EditorForm>
  )
}

/** The entries of one schedule */
function Entries({ template }: { template: ScheduleTemplate }) {
  const { ready: lists, error } = useTemplateLists()
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  const add = useChange('schedule_templates', schedules.addEntry)
  const update = useChange('schedule_templates', schedules.updateEntry)
  const remove = useChange('schedule_templates', schedules.removeEntry)
  const [added, setAdded] = useState(0)

  if (error) return <p role="alert">{error.message}</p>
  if (!lists) return <p className="text-muted-foreground">Loading…</p>

  return (
    <>
      {template.entries.length === 0 ? (
        <p className="text-muted-foreground">No entries yet.</p>
      ) : (
        <ul aria-label="Entries" className="flex flex-col gap-2">
          {inOrder(template.entries).map((entry) => {
            const linked = directory.data?.find((block) => block.id === entry.block_id)
            const title = entry.title ?? linked?.title ?? 'A repeating block'
            const details = [
              entry.start_time ? formatTime(entry.start_time) : 'No fixed schedule',
              entry.duration_minutes && `${entry.duration_minutes} minutes`,
              entry.block_id
                ? 'Repeating block'
                : lists.types.find((type) => type.id === entry.type_id)?.name,
            ].filter(Boolean)
            return (
              <ItemRow
                key={entry.id}
                label={title}
                onRemove={() => remove(entry.id)}
                edit={(close) => (
                  <EntryForm
                    entry={entry}
                    lists={lists}
                    submitLabel="Save"
                    onCancel={close}
                    onSave={async (values) => {
                      await update(entry.id, values)
                      close()
                    }}
                  />
                )}
              >
                <p className="font-medium">
                  <BlockIcon name={entry.block_id ? linked?.icon : entry.icon} />
                  {title}
                </p>
                <p className="text-sm text-muted-foreground">{details.join(' · ')}</p>
              </ItemRow>
            )
          })}
        </ul>
      )}
      <section aria-label="Add an entry" className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add an entry</h2>
        <EntryForm
          key={added}
          lists={lists}
          submitLabel="Add entry"
          onSave={async (values) => {
            await add(template.id, values)
            setAdded(added + 1)
          }}
        />
      </section>
    </>
  )
}

/** The schedules on the Templates page. One is opened to work on its entries */
export function SchedulesSection() {
  const [params, setParams] = useSearchParams()
  const templates = useQuery({ queryKey: ['schedule_templates'], queryFn: schedules.list })
  const groups = useQuery({ queryKey: ['focus_groups'], queryFn: focusGroups.list })
  const create = useChange('schedule_templates', schedules.create)
  const update = useChange('schedule_templates', schedules.update)
  const remove = useChange('schedule_templates', schedules.remove)
  const [added, setAdded] = useState(0)
  const opened = templates.data?.find((template) => template.id === params.get('template'))

  if (opened) {
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        <Link
          to="/templates/schedule-templates"
          className="inline-flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          All schedules
        </Link>
        <h2 className="text-lg font-medium">{opened.name}</h2>
        <Entries template={opened} />
      </div>
    )
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="text-muted-foreground">
        Routines and bundles of blocks. Put one on a day with “Apply template” on the Planning page
        or the Daily view.
      </p>
      <Loaded query={templates}>
        {(items) =>
          items.length === 0 ? (
            <p className="text-muted-foreground">Nothing here yet.</p>
          ) : (
            <>
              {byGroup(items, groups.data ?? []).map((group) => (
                <section key={group.name} aria-label={group.name}>
                  <h2 className="mb-2 text-sm font-medium text-muted-foreground">{group.name}</h2>
                  <ul className="flex flex-col gap-2">
                    {group.templates.map((template) => (
                      <ItemRow
                        key={template.id}
                        label={template.name}
                        onRemove={() => remove(template.id)}
                        extraActions={
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Entries of ${template.name}`}
                            onClick={() => setParams({ template: template.id })}
                          >
                            <ListChecks aria-hidden />
                            Entries ({template.entries.length})
                          </Button>
                        }
                        edit={(close) => (
                          <TemplateForm
                            template={template}
                            groups={groups.data ?? []}
                            submitLabel="Save"
                            onCancel={close}
                            onSave={async (values) => {
                              await update(template.id, values)
                              close()
                            }}
                          />
                        )}
                      >
                        <p className="font-medium">{template.name}</p>
                        {template.description && (
                          <p className="text-sm text-muted-foreground">{template.description}</p>
                        )}
                      </ItemRow>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )
        }
      </Loaded>
      <section aria-label="Add a schedule" className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add a schedule</h2>
        <TemplateForm
          key={added}
          groups={groups.data ?? []}
          submitLabel="Add schedule"
          onSave={async (values) => {
            await create(values)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}
