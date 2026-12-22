import type { PagedResult } from '#shared/types/common'
import type { CohortRowDto, CustomerDetailDto, CustomerListItemDto, CustomerSegmentDto } from '#shared/types/dto/customers'
import type { FilterSpec } from '#shared/types/filter-spec'
import { apiFetch, specQuery } from './client'

export const customersApi = {
  list: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<PagedResult<CustomerListItemDto>>('/customers', { query: specQuery(spec), signal }),

  segments: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<CustomerSegmentDto[]>('/customers/segments', { query: specQuery(spec, ['page', 'pageSize', 'sort', 'segments']), signal }),

  cohorts: (signal?: AbortSignal) => apiFetch<CohortRowDto[]>('/customers/cohorts', { signal }),

  get: (id: string, signal?: AbortSignal) =>
    apiFetch<CustomerDetailDto>(`/customers/${encodeURIComponent(id)}`, { signal }),
}
