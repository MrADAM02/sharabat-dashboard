// Importing db here makes the dataset hydrate at Worker startup, not inside the first request's
// 10 ms CPU budget (route handlers are lazy-loaded chunks). Export rows are pre-encoded, sort-key ranges computed and the daily rollups built too.
import { db } from '../utils/db'
import { warmOrderJson } from '../utils/order-json'
import { warmOrderSort } from '../utils/orders-query'
import { inventoryRows } from '../utils/inventory'
import { CUSTOMER_SORT_FIELDS, customerIndex, customersSortedBy } from '../utils/customers'
import { rollups } from '../utils/rollup'

export default defineNitroPlugin(() => {
  if (!db.orders.count) console.warn('[db] The dataset has no orders. Run `pnpm seed`.')
  warmOrderJson(db)
  warmOrderSort(db)
  inventoryRows(db)
  customerIndex(db)
  rollups(db)
  for (const field of CUSTOMER_SORT_FIELDS) for (const dir of ['asc', 'desc'] as const) customersSortedBy(db, { field, dir })
})
