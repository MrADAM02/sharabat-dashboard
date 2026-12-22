// GET /api/customers/{id} → CustomerDetailDto (phone/e-mail need customers.pii)
import type { CustomerDetailDto } from '#shared/types/dto/customers'

export default defineEventHandler((event): CustomerDetailDto => {
  const session = requirePermission(event, 'customers.read')
  const id = getRouterParam(event, 'id') ?? ''
  const index = customerIndexFromId(db, id)
  if (index < 0) throw problem(404, `Customer '${id}' was not found.`)
  return redact(customerDetail(db, index), session.permissions)
})
