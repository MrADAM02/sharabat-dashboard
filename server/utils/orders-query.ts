// Filter / sort / page engine for orders. Pure (no h3), unit-tested in tests/unit/orders-query.test.ts.
// Strategy: binary-search the date range (orders are sorted by time), then one pass over that slice.
import type { PagedResult } from '#shared/types/common'
import type { FilterSpec, SortSpec } from '#shared/types/filter-spec'
import type { OrderStatus } from '#shared/types/enums'
import { CHANNELS, COLLECTIONS, CUSTOMER_SEGMENTS, ORDER_STATUSES, PACK_TYPES, PAYMENT_METHODS } from '#shared/utils/enum-values'
import { DEFAULT_ORDER_SORT } from '#shared/utils/default-sort'
import { isoDateToDay } from '#shared/utils/riyadh-time'
import type { Db } from './hydrate'
import { ORDER_NUMBER_BASE } from '../data/format'

export const ORDER_SORT_FIELDS = ['createdAt', 'number', 'total', 'itemCount', 'customerName', 'status', 'channel', 'city'] as const
export type OrderSortField = (typeof ORDER_SORT_FIELDS)[number]

/** First index whose value is ≥ target, in an ascending Int32Array. */
export function lowerBound(values: Int32Array, target: number): number {
  let lo = 0
  let hi = values.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (values[mid]! < target) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** [start, end) of the orders placed in the spec's Riyadh date range. */
export function dateSlice(db: Db, spec: Pick<FilterSpec, 'from' | 'to'>): [number, number] {
  return [lowerBound(db.orders.day, isoDateToDay(spec.from)), lowerBound(db.orders.day, isoDateToDay(spec.to) + 1)]
}

function flags(all: readonly string[], selected: readonly string[]): Uint8Array | null {
  if (!selected.length) return null
  const out = new Uint8Array(all.length)
  for (const v of selected) {
    const i = all.indexOf(v)
    if (i >= 0) out[i] = 1
  }
  return out
}

function indexFlags(size: number, indexes: (number | undefined)[]): Uint8Array | null {
  if (!indexes.length) return null
  const out = new Uint8Array(size)
  for (const i of indexes) if (i !== undefined) out[i] = 1
  return out
}

function bitmask(all: readonly string[], selected: readonly string[]): number {
  return selected.reduce((m, v) => (all.indexOf(v) >= 0 ? m | (1 << all.indexOf(v)) : m), 0)
}

export interface OrderFilterOptions {
  /** Ignore spec.statuses (used for the status tab counts). */
  ignoreStatuses?: boolean
}

/** Matching order indexes, ascending (oldest first). */
export function filterOrders(db: Db, spec: FilterSpec, options: OrderFilterOptions = {}): Int32Array {
  const o = db.orders
  const [start, end] = dateSlice(db, spec)
  const channels = flags(CHANNELS, spec.channels)
  const payments = flags(PAYMENT_METHODS, spec.paymentMethods)
  const statuses = options.ignoreStatuses ? null : flags(ORDER_STATUSES, spec.statuses)
  const segments = flags(CUSTOMER_SEGMENTS, spec.segments)
  const regions = indexFlags(db.reference.regions.length, spec.regions.map(r => db.regionIndex.get(r)))
  const cities = indexFlags(db.reference.cities.length, spec.cities.map(c => db.cityIndex.get(c)))
  const collectionMask = bitmask(COLLECTIONS, spec.collections)
  const packMask = bitmask(PACK_TYPES, spec.packTypes)
  const coupon = spec.coupon === undefined ? undefined : (db.couponIndex.get(spec.coupon) ?? -2)
  const segmentOf = segments ? db.customers.map(c => CUSTOMER_SEGMENTS.indexOf(c.segment)) : null
  const search = parseSearch(spec.q)

  // A filter with values that match nothing (unknown city code…) must return nothing, not everything.
  if ((spec.collections.length && !collectionMask) || (spec.packTypes.length && !packMask)) return new Int32Array(0)

  const out = new Int32Array(Math.max(0, end - start))
  let count = 0
  for (let i = start; i < end; i++) {
    if (channels && !channels[o.channel[i]!]) continue
    if (payments && !payments[o.payment[i]!]) continue
    if (statuses && !statuses[o.status[i]!]) continue
    if (regions && !regions[o.region[i]!]) continue
    if (cities && !cities[o.city[i]!]) continue
    if (collectionMask && !(o.collectionMask[i]! & collectionMask)) continue
    if (packMask && !(o.packMask[i]! & packMask)) continue
    // Both product filters: one line must match both (a classic single + a sports 3-pack is no classic 3-pack).
    if (collectionMask && packMask && !hasLine(db, i, collectionMask, packMask)) continue
    if (coupon !== undefined && o.coupon[i] !== coupon) continue
    if (segmentOf && !segments![segmentOf[o.customer[i]!]!]) continue
    if (search && !matchesSearch(db, i, search)) continue
    out[count++] = i
  }
  return out.subarray(0, count)
}

function hasLine(db: Db, i: number, collectionMask: number, packMask: number): boolean {
  const o = db.orders
  for (let l = o.itemStart[i]!; l < o.itemStart[i + 1]!; l++) {
    const sku = db.skus[o.itemSku[l]!]!
    if (sku.collectionBit & collectionMask && sku.packBit & packMask) return true
  }
  return false
}

interface Search { text: string, number: number | null }

function parseSearch(q: string | undefined): Search | null {
  if (!q) return null
  const text = q.trim().toLowerCase()
  if (!text) return null
  const digits = /^(?:sh-?)?(\d{3,9})$/.exec(text)
  return { text, number: digits ? Number(digits[1]) : null }
}

function matchesSearch(db: Db, i: number, s: Search): boolean {
  if (s.number !== null && String(ORDER_NUMBER_BASE + i).includes(String(s.number))) return true
  return db.customers[db.orders.customer[i]!]!.search.includes(s.text)
}

function sortKey(db: Db, field: OrderSortField): ArrayLike<number> | null {
  const o = db.orders
  switch (field) {
    case 'createdAt':
    case 'number': return null // index order
    case 'total': return o.total
    case 'itemCount': return o.units
    case 'status': return o.status
    case 'channel': return o.channel
    case 'city': return o.city
    case 'customerName': return o.nameRank
  }
}

const keyMaxCache = new WeakMap<Db, Map<OrderSortField, number>>()

/** Largest value of a (non-negative) sort key over the whole dataset; index keys max out at count - 1. */
function keyMax(db: Db, field: OrderSortField): number {
  let perDb = keyMaxCache.get(db)
  if (!perDb) keyMaxCache.set(db, (perDb = new Map()))
  let max = perDb.get(field)
  if (max === undefined) {
    const key = sortKey(db, field)
    max = Math.max(0, db.orders.count - 1)
    if (key) {
      max = 0
      for (let i = 0; i < key.length; i++) if (key[i]! > max) max = key[i]!
    }
    perDb.set(field, max)
  }
  return max
}

/** Computes every sort key's maximum up front (called at startup). */
export function warmOrderSort(db: Db): void {
  for (const field of ORDER_SORT_FIELDS) keyMax(db, field)
}

export function isOrderSortField(field: string): field is OrderSortField {
  return (ORDER_SORT_FIELDS as readonly string[]).includes(field)
}

/** Sorts matching indexes. Ties fall back to newest first. Fields must be validated first. */
export function sortOrders(db: Db, indexes: Int32Array, sort: SortSpec[]): Int32Array {
  const specs = (sort.length ? sort : DEFAULT_ORDER_SORT).filter(s => isOrderSortField(s.field))
  const first = specs[0]
  // Fast paths: time order is index order.
  if (!first || first.field === 'createdAt' || first.field === 'number') {
    const asc = first?.dir === 'asc'
    return asc ? indexes.slice() : indexes.slice().reverse()
  }
  const keys = specs.map(s => ({
    key: sortKey(db, s.field as OrderSortField),
    max: keyMax(db, s.field as OrderSortField),
    asc: s.dir === 'asc',
  }))
  // Every key (and the index tie-break) packs into one exact integer below 2^53?
  let range = Math.max(1, db.orders.count)
  for (const k of keys) range *= k.max + 1
  return range <= Number.MAX_SAFE_INTEGER ? sortPacked(db, indexes, keys) : sortCompare(indexes, keys)
}

interface SortKey { key: ArrayLike<number> | null, max: number, asc: boolean }

/**
 * Packs (key₁, key₂, …, index) into one exact integer per row and uses the native Float64Array sort,
 * far cheaper on Workers than a JS comparator. Descending keys are stored as (max − value); the index
 * part is (count − 1 − i) so ties come out newest first.
 */
function sortPacked(db: Db, indexes: Int32Array, keys: SortKey[]): Int32Array {
  const n = Math.max(1, db.orders.count)
  const packed = new Float64Array(indexes.length)
  for (let k = 0; k < indexes.length; k++) {
    const i = indexes[k]!
    let v = 0
    for (const { key, max, asc } of keys) {
      const x = key ? key[i]! : i
      v = v * (max + 1) + (asc ? x : max - x)
    }
    packed[k] = v * n + (n - 1 - i)
  }
  packed.sort()
  const out = new Int32Array(indexes.length)
  for (let k = 0; k < packed.length; k++) out[k] = n - 1 - (packed[k]! % n)
  return out
}

/** Fallback when the keys don't fit in 53 bits. */
function sortCompare(indexes: Int32Array, keys: SortKey[]): Int32Array {
  const arr = Array.from(indexes)
  arr.sort((a, b) => {
    for (const { key, asc } of keys) {
      const d = key ? key[a]! - key[b]! : a - b
      if (d !== 0) return asc ? d : -d
    }
    return b - a
  })
  return Int32Array.from(arr)
}

export function paginate<T>(indexes: Int32Array, page: number, pageSize: number, map: (index: number) => T): PagedResult<T> {
  const totalCount = indexes.length
  const start = (page - 1) * pageSize
  const items: T[] = []
  for (let k = start; k < Math.min(start + pageSize, totalCount); k++) items.push(map(indexes[k]!))
  return { items, page, pageSize, totalCount, totalPages: Math.ceil(totalCount / pageSize) }
}

export function countByStatus(db: Db, indexes: Int32Array): Record<OrderStatus, number> {
  const counts = new Array<number>(ORDER_STATUSES.length).fill(0)
  for (const i of indexes) counts[db.orders.status[i]!]!++
  return Object.fromEntries(ORDER_STATUSES.map((s, k) => [s, counts[k]!])) as Record<OrderStatus, number>
}
