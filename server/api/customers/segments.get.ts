// GET /api/customers/segments → CustomerSegmentDto[] (active customers in the range, per segment)
import type { CustomerSegmentDto } from '#shared/types/dto/customers'

export default defineEventHandler((event): CustomerSegmentDto[] => {
  requirePermission(event, 'customers.read')
  return customerSegments(db, getFilterSpec(event))
})
