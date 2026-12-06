/** The legend of the ramp */
export function Ramp() {
  return (
    <div className="viz mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
      <span>Less done</span>
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          aria-hidden
          className="size-3 rounded-[3px]"
          style={{ background: `var(--viz-step-${step})` }}
        />
      ))}
      <span>More done</span>
    </div>
  )
}
