/** Percentage change (12.5 = +12.5 %), 1 dp; null without a comparable, non-zero previous value. */
export function changePct(value: number, previous: number | null): number | null {
  if (previous === null || previous === 0) return null
  return Math.round(((value - previous) / Math.abs(previous)) * 1000) / 10
}
