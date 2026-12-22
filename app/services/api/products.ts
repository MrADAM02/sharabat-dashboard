import type { PagedResult } from '#shared/types/common'
import type { InventoryRowDto, ProductDetailDto, ProductListItemDto } from '#shared/types/dto/products'
import type { FilterSpec } from '#shared/types/filter-spec'
import { apiFetch, specQuery } from './client'

export const productsApi = {
  list: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<PagedResult<ProductListItemDto>>('/products', { query: specQuery(spec), signal }),

  /** Detail with revenue per bucket over the spec's range. */
  get: (id: string, spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<ProductDetailDto>(`/products/${encodeURIComponent(id)}`, { query: specQuery(spec, ['page', 'pageSize', 'sort']), signal }),
}

export const inventoryApi = {
  list: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<PagedResult<InventoryRowDto>>('/inventory', { query: specQuery(spec), signal }),

  alerts: (signal?: AbortSignal) => apiFetch<InventoryRowDto[]>('/inventory/alerts', { signal }),
}
