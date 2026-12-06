/** From the lightest blue for a day where little was done, to the darkest for all of it */
export const stepFor = (share: number) =>
  `var(--viz-step-${share === 0 ? 1 : Math.min(5, Math.ceil(share * 4) + 1)})`
