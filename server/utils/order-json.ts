// Pre-serialized OrderListItemDto JSON for exports, kept as UTF-8 BYTES. On Workers, building and
// encoding a multi-megabyte string per request cost ~55 ms CPU for the full window (measured with
// `wrangler tail`), far over the Free plan's 10 ms. So rows are serialized and encoded ONCE (at
// startup, via server/plugins/db.ts) THROUGH redact() without finance fields, into one buffer; a
// request only copies byte ranges. Finance fields are a separate pre-encoded suffix per row, used
// only for callers with finance.view. List items carry no PII.
// tests/unit/order-json.test.ts checks the output equals redact(toOrderListItem()) for every role.
import { halalasToSar } from '#shared/utils/money'
import type { Db } from './hydrate'
import { toOrderListItem } from './order-dto'
import { redact, type RedactRules } from './redact'

interface EncodedRows {
  /** Row i is bytes [start[i], start[i + 1]) of `base`, WITHOUT its closing brace. */
  base: Uint8Array
  start: Uint32Array
  /** `,"costTotal":…,"grossProfit":…}` for row i is [fStart[i], fStart[i + 1]) of `finance`. */
  finance: Uint8Array
  fStart: Uint32Array
}

const cache = new WeakMap<Db, EncodedRows>()
const NO_FINANCE: RedactRules = { finance: false, pii: true }
const OPEN = 0x5B // [
const CLOSE = 0x5D // ]
const COMMA = 0x2C // ,
const BRACE = 0x7D // }

/** Encodes many strings into one buffer with offsets. */
function encodeAll(count: number, row: (i: number) => string): { bytes: Uint8Array, start: Uint32Array } {
  const encoder = new TextEncoder()
  const start = new Uint32Array(count + 1)
  let buf = new Uint8Array(1 << 20)
  let pos = 0
  for (let i = 0; i < count; i++) {
    const s = row(i)
    // UTF-8 needs at most 3 bytes per UTF-16 code unit.
    if (pos + s.length * 3 > buf.length) {
      const bigger = new Uint8Array(Math.max(buf.length * 2, pos + s.length * 3))
      bigger.set(buf.subarray(0, pos))
      buf = bigger
    }
    pos += encoder.encodeInto(s, buf.subarray(pos)).written
    start[i + 1] = pos
  }
  return { bytes: buf.slice(0, pos), start }
}

/** Builds the cache (idempotent). */
export function warmOrderJson(db: Db): EncodedRows {
  let rows = cache.get(db)
  if (!rows) {
    const o = db.orders
    const base = encodeAll(o.count, i => JSON.stringify(redact(toOrderListItem(db, i), NO_FINANCE)).slice(0, -1))
    // The DTO ends with `total`, and costTotal/grossProfit come right after it.
    const finance = encodeAll(o.count, i =>
      `,"costTotal":${halalasToSar(o.cost[i]!)},"grossProfit":${halalasToSar(o.grossProfit[i]!)}}`)
    rows = { base: base.bytes, start: base.start, finance: finance.bytes, fStart: finance.start }
    cache.set(db, rows)
  }
  return rows
}

/** UTF-8 JSON array of the given orders (in the given order), as OrderListItemDto[] redacted by `rules`. */
export function orderRowsJson(db: Db, indexes: Int32Array, rules: RedactRules): Uint8Array<ArrayBuffer> {
  const { base, start, finance, fStart } = warmOrderJson(db)
  const n = indexes.length
  let size = 2 + Math.max(0, n - 1)
  for (let k = 0; k < n; k++) {
    const i = indexes[k]!
    size += start[i + 1]! - start[i]! + (rules.finance ? fStart[i + 1]! - fStart[i]! : 1)
  }
  const out = new Uint8Array(size)
  let pos = 0
  out[pos++] = OPEN
  for (let k = 0; k < n; k++) {
    const i = indexes[k]!
    if (k) out[pos++] = COMMA
    out.set(base.subarray(start[i]!, start[i + 1]!), pos)
    pos += start[i + 1]! - start[i]!
    if (rules.finance) {
      out.set(finance.subarray(fStart[i]!, fStart[i + 1]!), pos)
      pos += fStart[i + 1]! - fStart[i]!
    }
    else {
      out[pos++] = BRACE
    }
  }
  out[pos] = CLOSE
  return out
}
