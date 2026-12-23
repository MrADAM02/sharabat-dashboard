// Aggregations behind /api/analytics/*. Pure (no h3), unit-tested in tests/unit/analytics.test.ts.
//
// Everything goes through ONE accumulator, so the KPI cards, the series and the breakdowns value
// orders identically and their totals agree (a unit test checks KPI revenue = Σ series = Σ channels):
// - order-level (no product filter): revenue = order total (VAT-inclusive, incl. shipping);
// - line-level (a collections/packTypes filter, or a product dimension such as collection): matching
//   lines only, each after a pro-rata share of the order discount, without shipping.
// Money is accumulated in halalas and converted to SAR at the end.
import type { CouponPerformanceDto, DateRange, BreakdownDimension, BreakdownDto, KpiSummaryDto, KpiValue, SeriesPoint, SeriesSplit, TimeSeriesDto, TopProductDto } from '#shared/types/dto/analytics'
import type { CompareMode, Granularity, Metric } from '#shared/types/enums'
import type { FilterSpec } from '#shared/types/filter-spec'
import type { IsoDate, Money, PagedResult } from '#shared/types/common'
import { CHANNELS, COLLECTIONS, CUSTOMER_SEGMENTS, ORDER_STATUSES, PACK_TYPES, PAYMENT_METHODS } from '#shared/utils/enum-values'
import { DEFAULT_COUPON_SORT } from '#shared/utils/default-sort'
import { changePct } from '#shared/utils/change-pct'
import { autoGranularity } from '#shared/utils/granularity'
import { halalasToSar } from '#shared/utils/money'
import { dayToIsoDate, daysInRange, isoDateToDay, monthStartDay, weekStartDay, addDays } from '#shared/utils/riyadh-time'
import type { Db } from './hydrate'
import { filterOrders } from './orders-query'
import { addRange, couponDiscount, onlyDateFilter, type RollupDimension, rollups } from './rollup'

const RETURNED = ORDER_STATUSES.indexOf('returned')

// ---------------------------------------------------------------- ranges

/** The range a KPI is compared with, or null for compare=none. */
export function compareRangeOf(range: DateRange, mode: CompareMode): DateRange | null {
  if (mode === 'none') return null
  if (mode === 'previousYear') return { from: shiftYear(range.from, -1), to: shiftYear(range.to, -1) }
  const days = daysInRange(range.from, range.to)
  const to = addDays(range.from, -1)
  return { from: addDays(to, -(days - 1)), to }
}

/** Same calendar date a year earlier; 29 Feb becomes 28 Feb. */
function shiftYear(value: IsoDate, years: number): IsoDate {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(y + years, m - 1, d))
  if (date.getUTCMonth() !== m - 1) date.setUTCDate(0)
  return date.toISOString().slice(0, 10)
}

/** A comparison is only meaningful when the whole compare range lies inside the dataset. */
export function rangeInData(db: Db, range: DateRange): boolean {
  return range.from >= db.meta.firstDate && range.to <= db.meta.anchorDate
}

/** Comparable range for the spec, or null when there is none (compare=none or outside the data). */
function usableCompare(db: Db, spec: FilterSpec): DateRange | null {
  const range = compareRangeOf(spec, spec.compare)
  return range && rangeInData(db, range) ? range : null
}


interface Buckets {
  /** First Riyadh day of each bucket. */
  starts: number[]
  /** Bucket of each day in the range (index = day − fromDay). */
  ofDay: Int32Array
  fromDay: number
}

function bucketsOf(range: DateRange, granularity: Granularity): Buckets {
  const fromDay = isoDateToDay(range.from)
  const toDay = isoDateToDay(range.to)
  const ofDay = new Int32Array(toDay - fromDay + 1)
  const starts: number[] = []
  const startOf = granularity === 'day' ? (d: number) => d : granularity === 'week' ? weekStartDay : monthStartDay
  for (let d = fromDay; d <= toDay; d++) {
    const s = startOf(d)
    if (starts[starts.length - 1] !== s) starts.push(s)
    ofDay[d - fromDay] = starts.length - 1
  }
  return { starts, ofDay, fromDay }
}

/** Each bucket's Riyadh days within the range: [first, last]. */
function bucketDays(bk: Buckets): [number, number][] {
  const toDay = bk.fromDay + bk.ofDay.length - 1
  return bk.starts.map((start, b) => [Math.max(start, bk.fromDay), b + 1 < bk.starts.length ? bk.starts[b + 1]! - 1 : toDay])
}

const rangeDays = (range: DateRange): [number, number] => [isoDateToDay(range.from), isoDateToDay(range.to)]

// ---------------------------------------------------------------- accumulation

interface ProductFilter { collections: number, packs: number, /** Product index, or −1. */ product: number }

function productFilterOf(spec: FilterSpec, product = -1): ProductFilter | null {
  if (!spec.collections.length && !spec.packTypes.length && product < 0) return null
  const mask = (all: readonly string[], selected: readonly string[]) =>
    selected.reduce((m, v) => (all.includes(v) ? m | (1 << all.indexOf(v)) : m), 0)
  return { collections: mask(COLLECTIONS, spec.collections), packs: mask(PACK_TYPES, spec.packTypes), product }
}

function lineMatches(db: Db, l: number, pf: ProductFilter | null): boolean {
  const o = db.orders
  return !pf || ((!pf.collections || (o.lineCollectionBit[l]! & pf.collections) !== 0)
    && (!pf.packs || (o.linePackBit[l]! & pf.packs) !== 0)
    && (pf.product < 0 || o.lineProduct[l] === pf.product))
}

/** Per-key sums. Money in halalas. */
export interface Accs {
  revenue: Float64Array
  orders: Float64Array
  units: Float64Array
  profit: Float64Array
  /** Goods revenue ex VAT (the base of gross margin). */
  net: Float64Array
  newCustomers: Float64Array
  returned: Float64Array
}

function newAccs(size: number): Accs {
  return {
    revenue: new Float64Array(size),
    orders: new Float64Array(size),
    units: new Float64Array(size),
    profit: new Float64Array(size),
    net: new Float64Array(size),
    newCustomers: new Float64Array(size),
    returned: new Float64Array(size),
  }
}

/**
 * Sums the measures of the given orders into `size` buckets.
 * - `orderKey(i)` picks the bucket of a whole order (−1 skips it); or
 * - `lineKey(l)` picks the bucket of each line l (an order counts once per bucket it touches).
 * Lines are valued (line-level) when there is a product filter or a `lineKey`.
 */
function accumulate(
  db: Db,
  indexes: Int32Array,
  pf: ProductFilter | null,
  size: number,
  orderKey: ((i: number) => number) | null,
  lineKey: ((l: number) => number) | null = null,
): Accs {
  const a = newAccs(size)
  const o = db.orders
  const lineLevel = pf !== null || lineKey !== null
  const lastOrder = lineKey ? new Int32Array(size).fill(-1) : null
  for (let k = 0; k < indexes.length; k++) {
    const i = indexes[k]!
    const first = o.firstOrder[i]!
    const returned = o.status[i] === RETURNED ? 1 : 0
    if (!lineLevel) {
      const b = orderKey!(i)
      if (b < 0) continue
      a.revenue[b]! += o.total[i]!
      a.units[b]! += o.units[i]!
      a.profit[b]! += o.grossProfit[i]!
      a.net[b]! += o.grossProfit[i]! + o.cost[i]!
      a.orders[b]!++
      a.newCustomers[b]! += first
      a.returned[b]! += returned
      continue
    }
    let revenue = 0
    let units = 0
    let profit = 0
    let net = 0
    let matched = false
    for (let l = o.itemStart[i]!; l < o.itemStart[i + 1]!; l++) {
      if (!lineMatches(db, l, pf)) continue
      const qty = o.itemQty[l]!
      const lineRevenue = o.lineRevenue[l]!
      const lineNet = o.lineNet[l]!
      const lineProfit = o.lineProfit[l]!
      if (lineKey) {
        const b = lineKey(l)
        a.revenue[b]! += lineRevenue
        a.units[b]! += qty
        a.profit[b]! += lineProfit
        a.net[b]! += lineNet
        if (lastOrder![b] !== i) {
          lastOrder![b] = i
          a.orders[b]!++
          a.newCustomers[b]! += first
          a.returned[b]! += returned
        }
      }
      else {
        revenue += lineRevenue
        units += qty
        profit += lineProfit
        net += lineNet
        matched = true
      }
    }
    if (lineKey || !matched) continue
    const b = orderKey!(i)
    if (b < 0) continue
    a.revenue[b]! += revenue
    a.units[b]! += units
    a.profit[b]! += profit
    a.net[b]! += net
    a.orders[b]!++
    a.newCustomers[b]! += first
    a.returned[b]! += returned
  }
  return a
}

/**
 * The same sums from the daily rollups, for specs that filter by date only: `keys` keys of `dim`
 * per day range, laid out range-major (index = range × keys + key), like accumulate()'s buckets.
 */
function rolled(db: Db, dim: RollupDimension, ranges: [number, number][], keys: number, keyStart = 0): Accs {
  const r = rollups(db)
  const a = newAccs(ranges.length * keys)
  ranges.forEach(([from, to], b) => addRange(r, dim, from, to, a, b * keys, keys, keyStart))
  return a
}

const round4 = (x: number) => Math.round(x * 10_000) / 10_000

/** A metric's value for bucket b. Money in SAR, ratios 0–1. */
function metricValue(a: Accs, b: number, metric: Metric): number {
  switch (metric) {
    case 'revenue': return halalasToSar(a.revenue[b]!)
    case 'orders': return a.orders[b]!
    case 'units': return a.units[b]!
    case 'grossProfit': return halalasToSar(a.profit[b]!)
    case 'newCustomers': return a.newCustomers[b]!
    case 'aov': return a.orders[b]! ? halalasToSar(Math.round(a.revenue[b]! / a.orders[b]!)) : 0
    case 'returnRate': return a.orders[b]! ? round4(a.returned[b]! / a.orders[b]!) : 0
  }
}

export function isAdditive(metric: Metric): boolean {
  return metric !== 'aov' && metric !== 'returnRate'
}

function inRange(spec: FilterSpec, range: DateRange): FilterSpec {
  return { ...spec, from: range.from, to: range.to }
}

// ---------------------------------------------------------------- endpoints

export function kpiSummary(db: Db, spec: FilterSpec, finance: boolean): KpiSummaryDto {
  const pf = productFilterOf(spec)
  const zero = () => 0
  const run = (range: DateRange) => onlyDateFilter(spec)
    ? rolled(db, 'total', [rangeDays(range)], 1)
    : accumulate(db, filterOrders(db, inRange(spec, range)), pf, 1, zero)
  const cur = run(spec)
  const cmp = compareRangeOf(spec, spec.compare)
  const prev = cmp && rangeInData(db, cmp) ? run(cmp) : null

  const kpi = (value: (a: Accs) => number): KpiValue => {
    const v = value(cur)
    const p = prev ? value(prev) : null
    return { value: v, previous: p, changePct: changePct(v, p) }
  }
  const margin = (a: Accs) => (a.net[0]! ? round4(a.profit[0]! / a.net[0]!) : 0)

  const summary: KpiSummaryDto = {
    range: { from: spec.from, to: spec.to },
    compareRange: cmp,
    revenue: kpi(a => metricValue(a, 0, 'revenue')),
    orders: kpi(a => metricValue(a, 0, 'orders')),
    aov: kpi(a => metricValue(a, 0, 'aov')),
    units: kpi(a => metricValue(a, 0, 'units')),
    newCustomers: kpi(a => metricValue(a, 0, 'newCustomers')),
    returnRate: kpi(a => metricValue(a, 0, 'returnRate')),
  }
  if (finance) summary.grossMargin = kpi(margin)
  return summary
}

interface Split { dim: RollupDimension, keys: string[], of: (i: number) => number }

function splitOf(db: Db, split: SeriesSplit): Split {
  const o = db.orders
  switch (split) {
    case 'channel': return { dim: 'channel', keys: [...CHANNELS], of: i => o.channel[i]! }
    case 'paymentMethod': return { dim: 'paymentMethod', keys: [...PAYMENT_METHODS], of: i => o.payment[i]! }
    case 'status': return { dim: 'status', keys: [...ORDER_STATUSES], of: i => o.status[i]! }
    case 'region': return { dim: 'region', keys: db.reference.regions.map(r => r.code), of: i => o.region[i]! }
  }
}

export function timeSeries(db: Db, spec: FilterSpec, metric: Metric, splitBy?: SeriesSplit): TimeSeriesDto {
  const granularity = spec.granularity ?? autoGranularity(spec)
  const pf = productFilterOf(spec)
  const o = db.orders

  const series = (range: DateRange, split: Split | null) => {
    const bk = bucketsOf(range, granularity)
    const width = split ? split.keys.length : 1
    const bucket = (i: number) => bk.ofDay[o.day[i]! - bk.fromDay]!
    const a = onlyDateFilter(spec)
      ? rolled(db, split ? split.dim : 'total', bucketDays(bk), width)
      : accumulate(db, filterOrders(db, inRange(spec, range)), pf, bk.starts.length * width,
          split ? i => bucket(i) * width + split.of(i) : bucket)
    return (s: number): SeriesPoint[] =>
      bk.starts.map((day, b) => ({ bucket: dayToIsoDate(day), value: metricValue(a, b * width + s, metric) }))
  }

  if (splitBy) {
    const split = splitOf(db, splitBy)
    const points = series(spec, split)
    return { metric, granularity, series: split.keys.map((key, s) => ({ key, points: points(s) })) }
  }
  const dto: TimeSeriesDto = { metric, granularity, series: [{ key: 'total', points: series(spec, null)(0) }] }
  const cmp = usableCompare(db, spec)
  if (cmp) dto.previous = series(cmp, null)(0)
  return dto
}

interface Dimension {
  keys: string[]
  order?: (i: number) => number
  line?: (l: number) => number
}

function dimensionOf(db: Db, by: BreakdownDimension): Dimension {
  const o = db.orders
  const ref = db.reference
  switch (by) {
    case 'channel': return { keys: [...CHANNELS], order: i => o.channel[i]! }
    case 'paymentMethod': return { keys: [...PAYMENT_METHODS], order: i => o.payment[i]! }
    case 'status': return { keys: [...ORDER_STATUSES], order: i => o.status[i]! }
    case 'region': return { keys: ref.regions.map(r => r.code), order: i => o.region[i]! }
    case 'city': return { keys: ref.cities.map(c => c.code), order: i => o.city[i]! }
    case 'coupon': return { keys: ref.coupons.map(c => c.code), order: i => o.coupon[i]! }
    case 'segment': {
      const seg = db.customers.map(c => CUSTOMER_SEGMENTS.indexOf(c.segment))
      return { keys: [...CUSTOMER_SEGMENTS], order: i => seg[o.customer[i]!]! }
    }
    case 'collection': return { keys: [...COLLECTIONS], line: l => 31 - Math.clz32(o.lineCollectionBit[l]!) }
    case 'packType': return { keys: [...PACK_TYPES], line: l => 31 - Math.clz32(o.linePackBit[l]!) }
  }
}

export function breakdown(db: Db, spec: FilterSpec, by: BreakdownDimension, metric: Metric): BreakdownDto {
  const dim = dimensionOf(db, by)
  const pf = productFilterOf(spec)
  const size = dim.keys.length
  const run = (range: DateRange) => onlyDateFilter(spec)
    ? rolled(db, by, [rangeDays(range)], size)
    : accumulate(db, filterOrders(db, inRange(spec, range)), pf, size, dim.order ?? null, dim.line ?? null)
  const cur = run(spec)
  const cmp = usableCompare(db, spec)
  const prev = cmp ? run(cmp) : null

  // Ratios (aov, returnRate) don't add up: their total is the overall ratio, and `share` is the share of orders.
  const additive = isAdditive(metric)
  let total = 0
  let orders = 0
  for (let k = 0; k < size; k++) {
    if (additive) total += metricValue(cur, k, metric)
    orders += cur.orders[k]!
  }
  if (!additive) {
    const all = newAccs(1)
    for (const key of ['revenue', 'orders', 'returned'] as const) all[key][0] = cur[key].reduce((s, v) => s + v, 0)
    total = metricValue(all, 0, metric)
  }
  total = metric === 'revenue' || metric === 'grossProfit' || metric === 'aov' ? Math.round(total * 100) / 100 : total

  const rows = dim.keys
    .map((key, k) => {
      const value = metricValue(cur, k, metric)
      const base = additive ? total : orders
      const part = additive ? value : cur.orders[k]!
      return { key, value, share: base ? round4(part / base) : 0, previous: prev ? metricValue(prev, k, metric) : null, orders: cur.orders[k]! }
    })
    .filter(r => r.orders > 0 || (r.previous ?? 0) > 0)
    .sort((x, y) => y.value - x.value || y.orders - x.orders)
    .map(({ orders: _o, ...row }) => row)

  return { dimension: by, metric, total, rows }
}

export function topProducts(db: Db, spec: FilterSpec, limit: number): TopProductDto[] {
  const pf = productFilterOf(spec)
  const size = db.products.length
  const product = (l: number) => db.orders.lineProduct[l]!
  const run = (range: DateRange) => onlyDateFilter(spec)
    ? rolled(db, 'product', [rangeDays(range)], size)
    : accumulate(db, filterOrders(db, inRange(spec, range)), pf, size, null, product)
  const cur = run(spec)
  const cmp = usableCompare(db, spec)
  const prev = cmp ? run(cmp) : null
  return db.products
    .map((p, k) => ({ p, k }))
    .filter(({ k }) => cur.units[k]! > 0)
    .sort((x, y) => cur.revenue[y.k]! - cur.revenue[x.k]! || cur.units[y.k]! - cur.units[x.k]!)
    .slice(0, limit)
    .map(({ p, k }) => ({
      productId: p.id,
      name: p.name,
      colorway: p.colorway,
      collection: p.collection,
      colorHex: p.colorHex,
      units: cur.units[k]!,
      revenue: halalasToSar(cur.revenue[k]!),
      changePct: prev ? changePct(cur.revenue[k]!, prev.revenue[k]!) : null,
    }))
}

/** Units and revenue (halalas, line level) per product index over the spec. */
export function salesByProduct(db: Db, spec: FilterSpec): { units: Float64Array, revenue: Float64Array } {
  const a = onlyDateFilter(spec)
    ? rolled(db, 'product', [rangeDays(spec)], db.products.length)
    : accumulate(db, filterOrders(db, spec), productFilterOf(spec), db.products.length, null, l => db.orders.lineProduct[l]!)
  return { units: a.units, revenue: a.revenue }
}

/** One product's revenue (SAR, line level) per bucket over the spec's range, and its totals. */
export function productSeries(db: Db, spec: FilterSpec, product: number): { granularity: Granularity, points: SeriesPoint[], units: number, revenue: Money } {
  const granularity = spec.granularity ?? autoGranularity(spec)
  const bk = bucketsOf(spec, granularity)
  const o = db.orders
  const a = onlyDateFilter(spec)
    ? rolled(db, 'product', bucketDays(bk), 1, product)
    : accumulate(db, filterOrders(db, spec), productFilterOf(spec, product), bk.starts.length, i => bk.ofDay[o.day[i]! - bk.fromDay]!)
  let units = 0
  let revenue = 0
  for (let b = 0; b < bk.starts.length; b++) {
    units += a.units[b]!
    revenue += a.revenue[b]!
  }
  return { granularity, units, revenue: halalasToSar(revenue), points: bk.starts.map((day, b) => ({ bucket: dayToIsoDate(day), value: metricValue(a, b, 'revenue') })) }
}

export const COUPON_SORT_FIELDS = ['code', 'orders', 'revenue', 'discountTotal', 'aov'] as const

/** Coupons used in the range (order filters apply, `coupon` is ignored). Revenue = order totals. */
export function couponPerformance(db: Db, spec: FilterSpec): PagedResult<CouponPerformanceDto> {
  const o = db.orders
  const n = db.reference.coupons.length
  const orders = new Float64Array(n)
  const revenue = new Float64Array(n)
  const discount = new Float64Array(n)
  const scope = { ...spec, coupon: undefined }
  if (onlyDateFilter(scope)) {
    const r = rollups(db)
    const [from, to] = rangeDays(spec)
    const a = rolled(db, 'coupon', [[from, to]], n)
    for (let k = 0; k < n; k++) {
      orders[k] = a.orders[k]!
      revenue[k] = a.revenue[k]!
      discount[k] = couponDiscount(r, k, from, to)
    }
  }
  else {
    for (const i of filterOrders(db, scope)) {
      const k = o.coupon[i]!
      if (k < 0) continue
      orders[k]!++
      revenue[k]! += o.total[i]!
      discount[k]! += o.discount[i]!
    }
  }
  const rows: CouponPerformanceDto[] = []
  db.reference.coupons.forEach((c, k) => {
    if (!orders[k]) return
    rows.push({
      code: c.code,
      campaign: c.campaign,
      discountType: c.discountType,
      discountValue: c.discountType === 'fixed' ? halalasToSar(c.discountValue) : c.discountValue,
      orders: orders[k]!,
      revenue: halalasToSar(revenue[k]!),
      discountTotal: halalasToSar(discount[k]!),
      aov: halalasToSar(Math.round(revenue[k]! / orders[k]!)),
    })
  })
  const sort = spec.sort.length ? spec.sort : DEFAULT_COUPON_SORT
  rows.sort((a, b) => {
    for (const s of sort) {
      const key = s.field as (typeof COUPON_SORT_FIELDS)[number]
      const d = key === 'code' ? a.code.localeCompare(b.code) : a[key] - b[key]
      if (d) return s.dir === 'asc' ? d : -d
    }
    return a.code.localeCompare(b.code)
  })
  const start = (spec.page - 1) * spec.pageSize
  return { items: rows.slice(start, start + spec.pageSize), page: spec.page, pageSize: spec.pageSize, totalCount: rows.length, totalPages: Math.ceil(rows.length / spec.pageSize) }
}
