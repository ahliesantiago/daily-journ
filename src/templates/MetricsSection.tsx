import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { metrics, type Metric } from '@/data/templates'
import { cn } from '@/lib/utils'
import { colorClass, colorNames, type ColorName } from './colors'
import { ChoiceGroup, EditorForm, Field } from './fields'
import { parse, useChange } from './helpers'
import { iconOf, type IconName } from './icons'
import { IconPicker } from './IconPicker'
import { ItemRow } from './ItemRow'
import { Loaded } from './Loaded'
import { metricSchema, type MetricInput } from './schemas'
import { OptionsEditor } from './OptionsEditor'
import { offeredOf, optionsOf, starterOptions, type MetricOption } from '@/metrics/options'

type Kind = MetricInput['kind']

const colorChoices = [
  { value: '' as const, label: 'No color', content: <span aria-hidden>–</span> },
  ...colorNames.map((value) => ({
    value,
    label: value[0]!.toUpperCase() + value.slice(1),
    className: colorClass(value),
  })),
]

const kindLabels: Record<Kind, string> = {
  rating: 'Rating',
  number: 'Number',
  yes_no: 'Yes or no',
  choice: 'Choice, such as feelings',
}

function describe(metric: Metric) {
  if (metric.kind === 'rating') return `Rating, out of ${metric.rating_max}`
  if (metric.kind === 'yes_no') return 'Yes or no'
  if (metric.kind === 'choice') {
    return `Choice: ${offeredOf(metric)
      .map((option) => option.label)
      .join(', ')}`
  }
  return metric.unit ? `Number, in ${metric.unit}` : 'Number'
}

function Editor({
  initial,
  /** A metric's kind can't change once it exists */
  kindLocked,
  submitLabel,
  onSave,
  onCancel,
}: {
  initial: {
    name: string
    kind: Kind
    ratingMax: string
    unit: string
    icon: IconName | ''
    color: ColorName | ''
    options: MetricOption[]
  }
  kindLocked?: boolean
  submitLabel: string
  onSave: (values: MetricInput) => Promise<void>
  onCancel?: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [kind, setKind] = useState(initial.kind)
  const [ratingMax, setRatingMax] = useState(initial.ratingMax)
  const [unit, setUnit] = useState(initial.unit)
  const [icon, setIcon] = useState(initial.icon)
  const [color, setColor] = useState(initial.color)
  const [options, setOptions] = useState(initial.options)
  const [saved] = useState(() => new Set(kindLocked ? initial.options.map((item) => item.id) : []))
  const id = useId()

  return (
    <EditorForm
      submitLabel={submitLabel}
      onCancel={onCancel}
      onSubmit={() =>
        onSave(
          parse(metricSchema, {
            name,
            kind,
            // Only a rating uses this
            ratingMax: kind === 'rating' ? Number(ratingMax) : 5,
            unit,
            icon,
            color,
            options: options.map((option) => ({ ...option, label: option.label.trim() })),
          }),
        )
      }
    >
      <Field label="Name" htmlFor={`${id}-name`}>
        <Input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Kind" htmlFor={`${id}-kind`}>
        <select
          id={`${id}-kind`}
          value={kind}
          disabled={kindLocked}
          onChange={(event) => setKind(event.target.value as Kind)}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm"
        >
          {(Object.keys(kindLabels) as Kind[]).map((value) => (
            <option key={value} value={value}>
              {kindLabels[value]}
            </option>
          ))}
        </select>
      </Field>
      {kind === 'choice' && <OptionsEditor options={options} saved={saved} onChange={setOptions} />}
      {kind === 'yes_no' || kind === 'choice' ? null : kind === 'rating' ? (
        <Field label="Out of" htmlFor={`${id}-max`}>
          <Input
            id={`${id}-max`}
            type="number"
            inputMode="numeric"
            min={2}
            max={10}
            value={ratingMax}
            onChange={(event) => setRatingMax(event.target.value)}
          />
        </Field>
      ) : (
        <Field label="Unit" htmlFor={`${id}-unit`}>
          <Input
            id={`${id}-unit`}
            value={unit}
            placeholder="kg, hours, …"
            onChange={(event) => setUnit(event.target.value)}
          />
        </Field>
      )}
      <IconPicker value={icon} onChange={setIcon} />
      <ChoiceGroup legend="Color" value={color} onChange={setColor} options={colorChoices} />
    </EditorForm>
  )
}

export function MetricsSection() {
  const query = useQuery({ queryKey: ['metrics'], queryFn: metrics.list })
  const create = useChange('metrics', metrics.create)
  const update = useChange('metrics', metrics.update)
  const remove = useChange('metrics', metrics.remove)
  const [added, setAdded] = useState(0)

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="text-muted-foreground">
        Daily values to track. The default metrics can be changed but not removed.
      </p>
      <Loaded query={query}>
        {(items) => (
          <ul className="flex flex-col gap-2">
            {items.map((item) => {
              const Icon = iconOf(item.icon)
              return (
                <ItemRow
                  key={item.id}
                  label={item.name}
                  onRemove={item.is_default ? undefined : () => remove(item.id)}
                  edit={(close) => (
                    <Editor
                      initial={{
                        name: item.name,
                        kind: item.kind as Kind,
                        ratingMax: String(item.rating_max ?? 5),
                        unit: item.unit ?? '',
                        icon: (item.icon ?? '') as IconName | '',
                        color: (item.color ?? '') as ColorName | '',
                        options: optionsOf(item),
                      }}
                      kindLocked
                      submitLabel="Save"
                      onCancel={close}
                      onSave={async (values) => {
                        await update(item.id, values)
                        close()
                      }}
                    />
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-md',
                        item.color ? colorClass(item.color) : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {Icon && <Icon aria-hidden className="size-5" />}
                    </span>
                    <div>
                      <p className="font-medium">
                        {item.name}
                        {item.is_default && (
                          <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                            Default
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">{describe(item)}</p>
                    </div>
                  </div>
                </ItemRow>
              )
            })}
          </ul>
        )}
      </Loaded>
      <section aria-label="Add a metric" className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-medium">Add a metric</h2>
        <Editor
          key={added}
          initial={{
            name: '',
            kind: 'rating',
            ratingMax: '5',
            unit: '',
            icon: '',
            color: '',
            options: starterOptions,
          }}
          submitLabel="Add metric"
          onSave={async (values) => {
            await create(values)
            setAdded(added + 1)
          }}
        />
      </section>
    </div>
  )
}
