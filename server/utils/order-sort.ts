import type { SortSpec } from '#shared/types/filter-spec'
import { isOrderSortField, ORDER_SORT_FIELDS } from './orders-query'

/** 400 ProblemDetails if a sort field is not sortable for orders. */
export function assertOrderSort(sort: SortSpec[]): void {
  const bad = sort.filter(s => !isOrderSortField(s.field)).map(s => s.field)
  if (bad.length) throw validationProblem({ sort: [`Cannot sort orders by: ${bad.join(', ')}. Use one of: ${ORDER_SORT_FIELDS.join(', ')}.`] })
}
