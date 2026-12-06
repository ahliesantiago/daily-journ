import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

/** A chart with its figures behind it: a table with the same values, one click away */
export function Figure({
  title,
  note,
  chart,
  columns,
  rows,
  refreshing,
}: {
  title: string
  /** Under the title: what is shown, or how to read it */
  note?: string
  chart: ReactNode
  columns: string[]
  rows: string[][]
  /** The numbers are being fetched again, and the old ones stay until the new arrive */
  refreshing?: boolean
}) {
  const [table, setTable] = useState(false)

  return (
    <section
      aria-label={title}
      className="rounded-xl border bg-card p-3 transition-opacity"
      style={{ opacity: refreshing ? 0.6 : 1 }}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">{title}</h3>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
        <Button variant="ghost" size="xs" aria-pressed={table} onClick={() => setTable(!table)}>
          {table ? 'Show chart' : 'Show table'}
        </Button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                {columns.map((column) => (
                  <th key={column} scope="col" className="py-1 pr-3 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="border-b last:border-0">
                  {row.map((cell, at) => (
                    <td key={at} className="py-1 pr-3 tabular-nums">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        chart
      )}
    </section>
  )
}
