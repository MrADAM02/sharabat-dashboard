// Pre-serialized OrderListItemDto JSON for exports. JSON.stringify costs ~2.5 µs per order, so a
// 30-day export (~2k rows) would blow the Workers Free plan's 10 ms CPU budget if done per request.
// Rows are serialized once (at startup, via server/plugins/db.ts) THROUGH redact() without finance
// fields; finance fields are appended only for callers with finance.view. List items carry no PII.
// tests/unit/order-json.test.ts checks this equals redact(toOrderListItem()) for every role.
import { halalasToSar } from '#shared/utils/money'
import type { Db } from './hydrate'
import { toOrderListItem } from './order-dto'
import { redact, type RedactRules } from './redact'

const cache = new WeakMap<Db, string[]>()
const NO_FINANCE: RedactRules = { finance: false, pii: true }

/** Builds the cache (idempotent). */
export function warmOrderJson(db: Db): string[] {
  let rows = cache.get(db)
  if (!rows) {
    rows = new Array<string>(db.orders.count)
    for (let i = 0; i < db.orders.count; i++) rows[i] = JSON.stringify(redact(toOrderListItem(db, i), NO_FINANCE))
    cache.set(db, rows)
  }
  return rows
}

/** JSON array of the given orders (in the given order), as OrderListItemDto[] redacted by `rules`. */
export function orderRowsJson(db: Db, indexes: Int32Array, rules: RedactRules): string {
  const rows = warmOrderJson(db)
  const out = new Array<string>(indexes.length)
  for (let k = 0; k < indexes.length; k++) {
    const i = indexes[k]!
    const base = rows[i]!
    // The DTO ends with `total`, and costTotal/grossProfit come right after it.
    out[k] = rules.finance
      ? `${base.slice(0, -1)},"costTotal":${halalasToSar(db.orders.cost[i]!)},"grossProfit":${halalasToSar(db.orders.grossProfit[i]!)}}`
      : base
  }
  return `[${out.join(',')}]`
}
