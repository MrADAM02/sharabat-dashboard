// Importing db here makes the dataset hydrate at Worker startup, not inside the first request's
// 10 ms CPU budget (route handlers are lazy-loaded chunks). Export rows are pre-serialized too.
import { db } from '../utils/db'
import { warmOrderJson } from '../utils/order-json'

export default defineNitroPlugin(() => {
  if (!db.orders.count) console.warn('[db] The dataset has no orders. Run `pnpm seed`.')
  warmOrderJson(db)
})
