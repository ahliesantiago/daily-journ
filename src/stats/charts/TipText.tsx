/** The value first, then what it is about */
export function TipText({
  value,
  label,
  detail,
}: {
  value: string
  label: string
  detail?: string
}) {
  return (
    <>
      <p className="text-sm font-semibold">{value}</p>
      <p className="text-muted-foreground">{label}</p>
      {detail && <p className="text-muted-foreground">{detail}</p>}
    </>
  )
}
