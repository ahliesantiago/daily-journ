import { useId } from 'react'
import { useScales } from './useScales'

/** In a block's form: whether completing it asks for a rating, and on which scale */
export function RatingSettings({
  canAsk,
  ask,
  onAsk,
  scaleId,
  onScale,
}: {
  canAsk: boolean
  ask: boolean
  onAsk: (ask: boolean) => void
  /** Empty for the default scale */
  scaleId: string
  onScale: (id: string) => void
}) {
  const id = useId()
  const scales = useScales().data ?? []
  const usual = scales.find((scale) => scale.is_default)

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">Rating</legend>
      {canAsk && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={ask} onChange={(event) => onAsk(event.target.checked)} />
          Ask for a rating when completed
        </label>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          Rating scale
        </label>
        <select
          id={id}
          value={scaleId}
          onChange={(event) => onScale(event.target.value)}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        >
          <option value="">Default{usual ? ` (${usual.name})` : ''}</option>
          {scales
            .filter((scale) => !scale.is_default)
            .map((scale) => (
              <option key={scale.id} value={scale.id}>
                {scale.name}
              </option>
            ))}
        </select>
      </div>
    </fieldset>
  )
}
