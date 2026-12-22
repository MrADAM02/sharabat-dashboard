// The series granularity used when a request doesn't set one. Shared so the client can label the
// chart before the response arrives, exactly as the server will bucket it.
import type { Granularity } from '../types/enums'
import { daysInRange } from './riyadh-time'

/** Day points up to ~3 months, weeks up to ~13 months (so weekly spikes stay visible), then months. */
export function autoGranularity(range: { from: string, to: string }): Granularity {
  const days = daysInRange(range.from, range.to)
  return days <= 92 ? 'day' : days <= 400 ? 'week' : 'month'
}
