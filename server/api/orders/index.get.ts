// GET /api/orders → PagedResult<OrderListItemDto>
import type { PagedResult } from '#shared/types/common'
import type { OrderListItemDto } from '#shared/types/dto/orders'

export default defineEventHandler((event): PagedResult<OrderListItemDto> => {
  const session = requirePermission(event, 'orders.read')
  const spec = getFilterSpec(event)
  assertOrderSort(spec.sort)
  const sorted = sortOrders(db, filterOrders(db, spec), spec.sort)
  return redact(paginate(sorted, spec.page, spec.pageSize, i => toOrderListItem(db, i)), session.permissions)
})
