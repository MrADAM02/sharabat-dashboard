// Default sort of list endpoints when `sort` is empty. Part of the API contract: the server applies
// it and the UI shows it as the active sort.
import type { SortSpec } from '../types/filter-spec'

export const DEFAULT_ORDER_SORT: readonly SortSpec[] = [{ field: 'createdAt', dir: 'desc' }]
