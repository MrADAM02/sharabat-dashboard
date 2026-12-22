// Date-range presets of the global filter bar. Pure; "today" is the dataset's anchor date and every
// range is clamped to the data window.
import type { IsoDate } from '../types/common'
import { addDays } from './riyadh-time'

export const RANGE_PRESETS = ['today', 'last7', 'last30', 'last90', 'mtd', 'qtd', 'ytd', 'last12m', 'all'] as const
export type RangePreset = (typeof RANGE_PRESETS)[number]

export interface DataWindow {
  today: IsoDate
  firstDate: IsoDate
}

export function presetRange(preset: RangePreset, { today, firstDate }: DataWindow): { from: IsoDate, to: IsoDate } {
  const [y, m] = today.split('-') as [string, string]
  const quarterMonth = String(Math.floor((Number(m) - 1) / 3) * 3 + 1).padStart(2, '0')
  const from: Record<RangePreset, IsoDate> = {
    today,
    last7: addDays(today, -6),
    last30: addDays(today, -29),
    last90: addDays(today, -89),
    mtd: `${y}-${m}-01`,
    qtd: `${y}-${quarterMonth}-01`,
    ytd: `${y}-01-01`,
    last12m: addDays(today, -364),
    all: firstDate,
  }
  return { from: from[preset] < firstDate ? firstDate : from[preset], to: today }
}

/** The preset a range equals, or 'custom'. The first match wins (e.g. mtd on the 1st equals today). */
export function matchPreset(range: { from: IsoDate, to: IsoDate }, window: DataWindow): RangePreset | 'custom' {
  return RANGE_PRESETS.find((p) => {
    const r = presetRange(p, window)
    return r.from === range.from && r.to === range.to
  }) ?? 'custom'
}
