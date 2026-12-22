// GET /api/customers → PagedResult<CustomerListItemDto>: customers with an order matching the filters
import type { PagedResult } from '#shared/types/common'
import type { CustomerListItemDto } from '#shared/types/dto/customers'

export default defineEventHandler((event): PagedResult<CustomerListItemDto> => {
  const session = requirePermission(event, 'customers.read')
  const spec = getFilterSpec(event)
  assertSort(spec.sort, CUSTOMER_SORT_FIELDS, 'customers')
  return redact(customerList(db, spec), session.permissions)
})
