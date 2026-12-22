// GET /api/orders/{id} → OrderDetailDto
import type { OrderDetailDto } from '#shared/types/dto/orders'

export default defineEventHandler((event): OrderDetailDto => {
  const session = requirePermission(event, 'orders.read')
  const id = getRouterParam(event, 'id') ?? ''
  const index = orderIndexFromId(db, id)
  if (index < 0) throw problem(404, `Order '${id}' was not found.`)
  return redact(toOrderDetail(db, index), session.permissions)
})
