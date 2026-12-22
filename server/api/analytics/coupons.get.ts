// GET /api/analytics/coupons → PagedResult<CouponPerformanceDto>
import type { PagedResult } from '#shared/types/common'
import type { CouponPerformanceDto } from '#shared/types/dto/analytics'

export default defineEventHandler((event): PagedResult<CouponPerformanceDto> => {
  requirePermission(event, 'marketing.view')
  const spec = getFilterSpec(event)
  assertSort(spec.sort, COUPON_SORT_FIELDS, 'coupons')
  return couponPerformance(db, spec)
})
