// GET /api/orders/status-counts → counts per status for the current filters, ignoring `statuses`.
import type { OrderStatusCountsDto } from '#shared/types/dto/orders'

export default defineEventHandler((event): OrderStatusCountsDto => {
  requirePermission(event, 'orders.read')
  const spec = getFilterSpec(event)
  return countByStatus(db, filterOrders(db, spec, { ignoreStatuses: true }))
})
