import { useTip } from './useTip'

export interface Row {
  key: string
  label: string
  /** Between 0 and 1, or empty when there is nothing to show */
  value: number | null
  /** At the end of the bar */
  text: string
  detail?: string
  /** The bar's color, when not the usual one */
  fill?: string
  onSelect?: () => void
  selected?: boolean
}

/** One thin bar for each row, with the figure at its tip. Bars share a baseline */
export function RankedBars({ rows, label }: { rows: Row[]; label: string }) {
  const tip = useTip()

  return (
    <div className="viz relative">
      <ul aria-label={label} className="flex flex-col gap-2.5">
        {rows.map((row) => {
          const content = (
            <>
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{row.label}</span>
                <span className="shrink-0 font-medium">{row.text}</span>
              </span>
              <span
                className="mt-1 block h-2 rounded-full"
                style={{ background: 'var(--viz-none)' }}
              >
                {row.value !== null && row.value > 0 && (
                  <span
                    className="block h-2 rounded-full"
                    style={{
                      width: `${row.value * 100}%`,
                      background: row.fill ?? 'var(--viz-series)',
                    }}
                  />
                )}
              </span>
            </>
          )
          return (
            <li key={row.key}>
              {row.onSelect ? (
                <button
                  type="button"
                  aria-pressed={row.selected}
                  onClick={row.onSelect}
                  className="w-full rounded-md px-2 py-1 text-left hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-pressed:bg-accent"
                >
                  {content}
                </button>
              ) : (
                <div className="px-2 py-1">{content}</div>
              )}
            </li>
          )
        })}
      </ul>
      {tip.box}
    </div>
  )
}
