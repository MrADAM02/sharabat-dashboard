// Daily rollups: per-day prefix sums of the order measures, one cube per breakdown dimension, built
// once at Worker startup (server/plugins/db.ts). A query that filters by date range only then costs
// a subtraction per key and bucket instead of a pass over every order and line in the range: the
// "All time" views drop from a full-window scan to a few hundred array reads.
// Exact: amounts are integer halalas and counts, so the sums equal what accumulate() computes
// (a unit test compares both paths). Pure (no h3).
// The build runs cold at startup, so it is written as flat typed-array loops: one interleaved
// Float64Array per cube, no closures or allocation per order.
import type { FilterSpec } from '#shared/types/filter-spec'
import { CHANNELS, COLLECTIONS, CUSTOMER_SEGMENTS, ORDER_STATUSES, PACK_TYPES, PAYMENT_METHODS } from '#shared/utils/enum-values'
import { isoDateToDay } from '#shared/utils/riyadh-time'
import type { Accs } from './analytics'
import type { Db } from './hydrate'

export type RollupDimension =
  | 'total' | 'channel' | 'paymentMethod' | 'status' | 'region' | 'city' | 'coupon' | 'segment'
  | 'collection' | 'packType' | 'product'

/** Interleaved measure slots of a cube cell. */
const M = 8
const REVENUE = 0
const ORDERS = 1
const UNITS = 2
const PROFIT = 3
const NET = 4
const NEW_CUSTOMERS = 5
const RETURNED = 6
const DISCOUNT = 7 // order-level cubes only (the coupons table)
const ACC_SLOTS = [['revenue', REVENUE], ['orders', ORDERS], ['units', UNITS], ['profit', PROFIT], ['net', NET], ['newCustomers', NEW_CUSTOMERS], ['returned', RETURNED]] as const

/** Prefix sums: data[((d + 1) × keys + k) × M + slot] = sum over days 0…d (day 0 = first dataset day). */
interface Cube {
  keys: number
  data: Float64Array
}

export interface Rollups {
  firstDay: number
  lastDay: number
  cubes: Record<RollupDimension, Cube>
}

const cache = new WeakMap<Db, Rollups>()

/**
 * True when the spec restricts orders by date range only, the one case the rollups answer. Mirrors
 * the filters of filterOrders(); keep the two in sync.
 */
export function onlyDateFilter(spec: FilterSpec): boolean {
  return !spec.channels.length && !spec.regions.length && !spec.collections.length && !spec.packTypes.length
    && !spec.cities.length && !spec.statuses.length && !spec.paymentMethods.length && !spec.segments.length
    && spec.coupon === undefined && !spec.q?.trim()
}

const newCube = (days: number, keys: number): Cube => ({ keys, data: new Float64Array((days + 1) * keys * M) })

function addOrder(a: Float64Array, at: number, revenue: number, units: number, profit: number, net: number, first: number, returned: number, discount: number) {
  a[at + REVENUE]! += revenue
  a[at + ORDERS]! += 1
  a[at + UNITS]! += units
  a[at + PROFIT]! += profit
  a[at + NET]! += net
  a[at + NEW_CUSTOMERS]! += first
  a[at + RETURNED]! += returned
  a[at + DISCOUNT]! += discount
}

function addLine(a: Float64Array, at: number, revenue: number, units: number, profit: number, net: number, newOrder: boolean, first: number, returned: number) {
  a[at + REVENUE]! += revenue
  a[at + UNITS]! += units
  a[at + PROFIT]! += profit
  a[at + NET]! += net
  if (newOrder) {
    a[at + ORDERS]! += 1
    a[at + NEW_CUSTOMERS]! += first
    a[at + RETURNED]! += returned
  }
}

export function rollups(db: Db): Rollups {
  let r = cache.get(db)
  if (r) return r
  const o = db.orders
  const ref = db.reference
  const firstDay = isoDateToDay(db.meta.firstDate)
  const lastDay = isoDateToDay(db.meta.anchorDate)
  const days = lastDay - firstDay + 1

  const total = newCube(days, 1)
  const channel = newCube(days, CHANNELS.length)
  const payment = newCube(days, PAYMENT_METHODS.length)
  const status = newCube(days, ORDER_STATUSES.length)
  const region = newCube(days, ref.regions.length)
  const city = newCube(days, ref.cities.length)
  const coupon = newCube(days, Math.max(1, ref.coupons.length))
  const segment = newCube(days, CUSTOMER_SEGMENTS.length)
  const collection = newCube(days, COLLECTIONS.length)
  const pack = newCube(days, PACK_TYPES.length)
  const product = newCube(days, Math.max(1, db.products.length))

  const segmentOf = new Int32Array(db.customers.length)
  db.customers.forEach((c, k) => (segmentOf[k] = CUSTOMER_SEGMENTS.indexOf(c.segment)))
  const returnedStatus = ORDER_STATUSES.indexOf('returned')
  // Last order counted per line key, so an order counts once per key it touches.
  const seenCollection = new Int32Array(collection.keys).fill(-1)
  const seenPack = new Int32Array(pack.keys).fill(-1)
  const seenProduct = new Int32Array(product.keys).fill(-1)

  for (let i = 0; i < o.count; i++) {
    const d1 = o.day[i]! - firstDay + 1
    if (d1 < 1 || d1 > days) continue
    const revenue = o.total[i]!
    const units = o.units[i]!
    const profit = o.grossProfit[i]!
    const net = profit + o.cost[i]!
    const first = o.firstOrder[i]!
    const returned = o.status[i] === returnedStatus ? 1 : 0
    const discount = o.discount[i]!
    addOrder(total.data, d1 * M, revenue, units, profit, net, first, returned, discount)
    addOrder(channel.data, (d1 * channel.keys + o.channel[i]!) * M, revenue, units, profit, net, first, returned, discount)
    addOrder(payment.data, (d1 * payment.keys + o.payment[i]!) * M, revenue, units, profit, net, first, returned, discount)
    addOrder(status.data, (d1 * status.keys + o.status[i]!) * M, revenue, units, profit, net, first, returned, discount)
    addOrder(region.data, (d1 * region.keys + o.region[i]!) * M, revenue, units, profit, net, first, returned, discount)
    addOrder(city.data, (d1 * city.keys + o.city[i]!) * M, revenue, units, profit, net, first, returned, discount)
    if (o.coupon[i]! >= 0) addOrder(coupon.data, (d1 * coupon.keys + o.coupon[i]!) * M, revenue, units, profit, net, first, returned, discount)
    addOrder(segment.data, (d1 * segment.keys + segmentOf[o.customer[i]!]!) * M, revenue, units, profit, net, first, returned, discount)

    for (let l = o.itemStart[i]!; l < o.itemStart[i + 1]!; l++) {
      const lr = o.lineRevenue[l]!
      const lq = o.itemQty[l]!
      const lp = o.lineProfit[l]!
      const ln = o.lineNet[l]!
      // Collection and pack keys are bit positions, as in analytics' dimensionOf.
      const kc = 31 - Math.clz32(o.lineCollectionBit[l]!)
      const kp = 31 - Math.clz32(o.linePackBit[l]!)
      const kr = o.lineProduct[l]!
      addLine(collection.data, (d1 * collection.keys + kc) * M, lr, lq, lp, ln, seenCollection[kc] !== i, first, returned)
      addLine(pack.data, (d1 * pack.keys + kp) * M, lr, lq, lp, ln, seenPack[kp] !== i, first, returned)
      addLine(product.data, (d1 * product.keys + kr) * M, lr, lq, lp, ln, seenProduct[kr] !== i, first, returned)
      seenCollection[kc] = i
      seenPack[kp] = i
      seenProduct[kr] = i
    }
  }

  const cubes: Record<RollupDimension, Cube> = {
    total, channel, paymentMethod: payment, status, region, city, coupon, segment, collection, packType: pack, product,
  }
  for (const cube of Object.values(cubes)) {
    const a = cube.data
    const stride = cube.keys * M
    for (let at = stride; at < a.length; at++) a[at]! += a[at - stride]!
  }
  r = { firstDay, lastDay, cubes }
  cache.set(db, r)
  return r
}

/** [lo, hi) day offsets of [fromDay, toDay] clamped to the dataset, or null when empty. */
function span(r: Rollups, fromDay: number, toDay: number): [number, number] | null {
  const from = Math.max(fromDay, r.firstDay) - r.firstDay
  const to = Math.min(toDay, r.lastDay) - r.firstDay
  return from > to ? null : [from, to + 1]
}

/**
 * Adds the sums of `dim` over Riyadh days [fromDay, toDay] (clamped to the dataset) into `out`:
 * cube keys `keyStart` … `keyStart + count − 1` go to `out` keys `offset` … `offset + count − 1`.
 */
export function addRange(r: Rollups, dim: RollupDimension, fromDay: number, toDay: number, out: Accs, offset: number, count: number, keyStart = 0) {
  const s = span(r, fromDay, toDay)
  if (!s) return
  const cube = r.cubes[dim]
  const a = cube.data
  const lo = (s[0] * cube.keys + keyStart) * M
  const hi = (s[1] * cube.keys + keyStart) * M
  for (const [name, slot] of ACC_SLOTS) {
    const target = out[name]
    for (let k = 0; k < count; k++) target[offset + k]! += a[hi + k * M + slot]! - a[lo + k * M + slot]!
  }
}

/** Discount total (halalas) of one coupon over [fromDay, toDay]. */
export function couponDiscount(r: Rollups, key: number, fromDay: number, toDay: number): number {
  const s = span(r, fromDay, toDay)
  if (!s) return 0
  const cube = r.cubes.coupon
  return cube.data[(s[1] * cube.keys + key) * M + DISCOUNT]! - cube.data[(s[0] * cube.keys + key) * M + DISCOUNT]!
}
