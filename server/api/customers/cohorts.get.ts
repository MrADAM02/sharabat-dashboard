// GET /api/customers/cohorts → CohortRowDto[]: the last 12 monthly cohorts (by first order), all channels
import type { CohortRowDto } from '#shared/types/dto/customers'

export default defineEventHandler((event): CohortRowDto[] => {
  requirePermission(event, 'customers.read')
  return customerCohorts(db)
})
