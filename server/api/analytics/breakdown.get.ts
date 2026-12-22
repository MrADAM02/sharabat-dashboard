// GET /api/analytics/breakdown?by=&metric= → BreakdownDto
import type { BreakdownDimension, BreakdownDto } from '#shared/types/dto/analytics'
import { BREAKDOWN_DIMENSIONS, METRICS } from '#shared/utils/enum-values'

/** Dimensions beyond the Overview's need analytics.view. */
const ANALYTICS_ONLY: readonly BreakdownDimension[] = ['region', 'coupon', 'segment']

export default defineEventHandler((event): BreakdownDto => {
  const session = requirePermission(event, 'dashboard.view')
  const spec = getFilterSpec(event)
  const by = getEnumParam(event, 'by', BREAKDOWN_DIMENSIONS, 'channel')
  const metric = getEnumParam(event, 'metric', METRICS, 'revenue')
  if (ANALYTICS_ONLY.includes(by)) requirePermission(event, 'analytics.view')
  if (metric === 'grossProfit') requirePermission(event, 'finance.view')
  return redact(breakdown(db, spec, by, metric), session.permissions)
})
