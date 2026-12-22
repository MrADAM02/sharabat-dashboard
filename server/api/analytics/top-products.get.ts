// GET /api/analytics/top-products?limit= → TopProductDto[] (by revenue)
import type { TopProductDto } from '#shared/types/dto/analytics'

export default defineEventHandler((event): TopProductDto[] => {
  const session = requirePermission(event, 'dashboard.view')
  const spec = getFilterSpec(event)
  const limit = getIntParam(event, 'limit', { min: 1, max: 50, fallback: 10 })
  return redact(topProducts(db, spec, limit), session.permissions)
})
