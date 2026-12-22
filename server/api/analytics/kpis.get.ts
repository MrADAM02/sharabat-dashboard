// GET /api/analytics/kpis → KpiSummaryDto (grossMargin only with finance.view)
import type { KpiSummaryDto } from '#shared/types/dto/analytics'

export default defineEventHandler((event): KpiSummaryDto => {
  const session = requirePermission(event, 'dashboard.view')
  const spec = getFilterSpec(event)
  return redact(kpiSummary(db, spec, session.permissions.includes('finance.view')), session.permissions)
})
