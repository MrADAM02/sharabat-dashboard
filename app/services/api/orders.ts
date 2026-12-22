import type { PagedResult } from '#shared/types/common'
import type { OrderDetailDto, OrderListItemDto, OrderStatusCountsDto } from '#shared/types/dto/orders'
import type { FilterSpec } from '#shared/types/filter-spec'
import { apiFetch, specQuery } from './client'

export const ordersApi = {
  list: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<PagedResult<OrderListItemDto>>('/orders', { query: specQuery(spec), signal }),

  /** Counts per status for the status tabs; the server ignores `statuses` here. */
  statusCounts: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<OrderStatusCountsDto>('/orders/status-counts', { query: specQuery(spec, ['statuses', 'page', 'pageSize', 'sort']), signal }),

  get: (id: string, signal?: AbortSignal) =>
    apiFetch<OrderDetailDto>(`/orders/${encodeURIComponent(id)}`, { signal }),

  /** Every matching order (current sort, no paging), redacted for the caller's permissions. */
  export: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<OrderListItemDto[]>('/orders/export', { query: specQuery(spec, ['page', 'pageSize']), signal }),
}
