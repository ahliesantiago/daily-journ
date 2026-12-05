/**
 * What is being looked at, such as the day. On phones it has a line of its own, in full.
 * On larger screens it sits in the row of controls, in short
 */
export function ViewHeading({ full, short }: { full: string; short: string }) {
  return (
    <h2
      aria-label={full}
      className="max-md:order-last max-md:basis-full text-sm font-medium whitespace-nowrap md:px-1 md:text-base"
    >
      <span className="md:hidden">{full}</span>
      <span className="max-md:hidden">{short}</span>
    </h2>
  )
}
