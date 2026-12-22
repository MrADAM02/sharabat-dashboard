// What list endpoints sort by when `sort` is empty. Shared so tables show it as the active sort.
import type { SortSpec } from '../types/filter-spec'

export const DEFAULT_ORDER_SORT: readonly SortSpec[] = [{ field: 'createdAt', dir: 'desc' }]
export const DEFAULT_PRODUCT_SORT: readonly SortSpec[] = [{ field: 'revenue', dir: 'desc' }]
/** Most urgent first: out, then low, then least cover. */
export const DEFAULT_INVENTORY_SORT: readonly SortSpec[] = [{ field: 'status', dir: 'desc' }, { field: 'daysOfCover', dir: 'asc' }]
export const DEFAULT_CUSTOMER_SORT: readonly SortSpec[] = [{ field: 'lastOrderAt', dir: 'desc' }]
export const DEFAULT_COUPON_SORT: readonly SortSpec[] = [{ field: 'revenue', dir: 'desc' }]
