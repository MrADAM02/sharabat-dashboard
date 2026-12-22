// GET /api/orders/export → OrderListItemDto[] for the current filters and sort (no paging), redacted.
// Served from pre-serialized rows (server/utils/order-json.ts) to stay inside the Worker CPU budget.
const EXPORT_LIMIT = 20_000

export default defineEventHandler((event) => {
  const session = requirePermission(event, 'orders.export')
  const spec = getFilterSpec(event)
  assertOrderSort(spec.sort)
  const sorted = sortOrders(db, filterOrders(db, spec), spec.sort)
  if (sorted.length > EXPORT_LIMIT) {
    throw validationProblem({ from: [`The export is limited to ${EXPORT_LIMIT} orders; narrow the date range or filters.`] })
  }
  setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
  return orderRowsJson(db, sorted, rulesFor(session.permissions))
})
