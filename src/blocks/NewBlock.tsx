import { blocks } from '@/data/blocks'
import { fallbackDuration } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { useChange } from '@/templates/helpers'
import { BlockForm } from './BlockForm'
import type { TemplateLists } from './useTemplateLists'

/** The form for a new block, in a card above a list */
export function NewBlock({
  title,
  typeId,
  goalIds,
  lists,
  onClose,
}: {
  title: string
  /** The Goals & Projects items it begins linked to */
  goalIds?: string[]
  /** The type chosen to begin with */
  typeId?: string
  lists: TemplateLists
  onClose: () => void
}) {
  const defaultDuration = useSettings().data?.defaultDurationMinutes ?? fallbackDuration
  const create = useChange('blocks', blocks.create)

  return (
    <section aria-label={`Add a ${title}`} className="rounded-xl border bg-card p-4">
      <h2 className="mb-3 font-medium">New {title}</h2>
      <BlockForm
        typeId={typeId}
        goalIds={goalIds}
        lists={lists}
        defaultDuration={defaultDuration}
        submitLabel={`Add ${title}`}
        onCancel={onClose}
        onSave={async (values) => {
          await create(values)
          onClose()
        }}
      />
    </section>
  )
}
