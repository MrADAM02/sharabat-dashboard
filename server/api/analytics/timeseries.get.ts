// GET /api/analytics/timeseries?metric=&splitBy= → TimeSeriesDto
import type { TimeSeriesDto } from '#shared/types/dto/analytics'
import { METRICS, SERIES_SPLITS } from '#shared/utils/enum-values'

export default defineEventHandler((event): TimeSeriesDto => {
  const session = requirePermission(event, 'dashboard.view')
  const spec = getFilterSpec(event)
  const metric = getEnumParam(event, 'metric', METRICS, 'revenue')
  const splitBy = getEnumParam(event, 'splitBy', SERIES_SPLITS)
  if (metric === 'grossProfit') requirePermission(event, 'finance.view')
  if (splitBy === 'region') requirePermission(event, 'analytics.view')
  return redact(timeSeries(db, spec, metric, splitBy), session.permissions)
})
