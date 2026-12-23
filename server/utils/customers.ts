// Customer queries. Pure (no h3), unit-tested in tests/unit/catalog.test.ts.
// "Active" customers are those with at least one order matching the spec (range + order filters),
// so the Customers page follows the global filters. Order counts, LTV and segments are lifetime.
import type { PagedResult } from '#shared/types/common'
import type { CohortRowDto, CustomerDetailDto, CustomerListItemDto, CustomerSegmentDto } from '#shared/types/dto/customers'
import type { FilterSpec, SortSpec } from '#shared/types/filter-spec'
import { DEFAULT_CUSTOMER_SORT } from '#shared/utils/default-sort'
import { CUSTOMER_SEGMENTS } from '#shared/utils/enum-values'
import { halalasToSar } from '#shared/utils/money'
import { dayToIsoDate, riyadhDay, toIsoDateTime } from '#shared/utils/riyadh-time'
import type { Customer, Db } from './hydrate'
import { formatPhone, toOrderListItem } from './order-dto'
import { dateSlice, filterOrders } from './orders-query'
import { onlyDateFilter } from './rollup'

export const CUSTOMER_SORT_FIELDS = ['name', 'ltv', 'orderCount', 'firstOrderAt', 'lastOrderAt'] as const
export const RECENT_ORDERS = 10
export const COHORT_MONTHS = 12

interface CustomerIndex {
  /** Orders of customer c are orders[start[c]] … orders[start[c + 1] − 1], oldest first. */
  start: Int32Array
  orders: Int32Array
  cohorts: CohortRowDto[]
}

const cache = new WeakMap<Db, CustomerIndex>()

/** part ÷ whole as a 4 dp ratio (0 when whole is 0). */
function ratio(part: number, whole: number): number {
  return whole ? Math.round((part * 10_000) / whole) / 10_000 : 0
}

/** Average in halalas → SAR (0 when there is nothing to average). */
function averageSar(total: number, count: number): number {
  return count ? halalasToSar(Math.round(total / count)) : 0
}

/** Riyadh calendar month as a running number (year × 12 + month index). */
function monthOf(ms: number): number {
  const iso = dayToIsoDate(riyadhDay(ms))
  return Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1
}

function monthKey(month: number): string {
  return `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`
}

/** Per-customer order lists and the (spec-independent) cohort table, built once per db. */
export function customerIndex(db: Db): CustomerIndex {
  let index = cache.get(db)
  if (index) return index
  const o = db.orders
  const n = db.customers.length
  const start = new Int32Array(n + 1)
  for (let i = 0; i < o.count; i++) start[o.customer[i]! + 1]!++
  for (let c = 0; c < n; c++) start[c + 1]! += start[c]!
  const fill = start.slice(0, n)
  const orders = new Int32Array(o.count)
  for (let i = 0; i < o.count; i++) orders[fill[o.customer[i]!]!++] = i

  // Cohorts: the last COHORT_MONTHS months of first orders, retention up to the anchor month.
  const last = monthOf(Date.parse(`${db.meta.anchorDate}T12:00:00+03:00`))
  const first = last - COHORT_MONTHS + 1
  const size = new Array<number>(COHORT_MONTHS).fill(0)
  const active = Array.from({ length: COHORT_MONTHS }, (_, k) => new Array<number>(COHORT_MONTHS - k).fill(0))
  const orderMonth = new Int32Array(o.count)
  let prevDay = -1
  let prevMonth = 0
  for (let i = 0; i < o.count; i++) {
    if (o.day[i] !== prevDay) {
      prevDay = o.day[i]!
      prevMonth = monthOf(o.createdMs[i]!)
    }
    orderMonth[i] = prevMonth
  }
  for (let c = 0; c < n; c++) {
    if (start[c] === start[c + 1]) continue
    const k = orderMonth[orders[start[c]!]!]! - first
    if (k < 0) continue
    size[k]!++
    let seen = -1
    for (let j = start[c]!; j < start[c + 1]!; j++) {
      const m = orderMonth[orders[j]!]! - first - k
      if (m !== seen) {
        active[k]![m]!++
        seen = m
      }
    }
  }
  const cohorts = size.map((s, k) => ({
    cohort: monthKey(first + k),
    size: s,
    retention: active[k]!.map(a => ratio(a, s)),
  }))

  index = { start, orders, cohorts }
  cache.set(db, index)
  return index
}

export function toCustomerListItem(db: Db, c: Customer): CustomerListItemDto {
  return {
    id: c.id,
    name: c.name,
    phone: formatPhone(c.phone),
    city: db.reference.cities[c.city]!.code,
    regionCode: db.reference.regions[c.region]!.code,
    segment: c.segment,
    preferredChannel: c.preferredChannel,
    firstOrderAt: toIsoDateTime(c.firstMs),
    lastOrderAt: toIsoDateTime(c.lastMs),
    orderCount: c.orderCount,
    ltv: halalasToSar(c.ltv),
  }
}

/** Customers with at least one order matching the spec, how many, and their matching revenue (halalas). */
function activeCustomers(db: Db, spec: FilterSpec): { active: Uint8Array, count: number, revenue: Float64Array } {
  const active = new Uint8Array(db.customers.length)
  const revenue = new Float64Array(db.customers.length)
  let count = 0
  if (onlyDateFilter(spec)) {
    // Date range only: read the slice directly, without building an index list (the "All time" case).
    const [start, end] = dateSlice(db, spec)
    const customer = db.orders.customer
    const total = db.orders.total
    for (let i = start; i < end; i++) {
      const c = customer[i]!
      count += 1 - active[c]!
      active[c] = 1
      revenue[c]! += total[i]!
    }
    return { active, count, revenue }
  }
  for (const i of filterOrders(db, spec)) {
    const c = db.orders.customer[i]!
    count += 1 - active[c]!
    active[c] = 1
    revenue[c]! += db.orders.total[i]!
  }
  return { active, count, revenue }
}

function sortValue(c: Customer, field: string): number {
  switch (field) {
    case 'name': return c.nameRank
    case 'ltv': return c.ltv
    case 'orderCount': return c.orderCount
    case 'firstOrderAt': return Math.floor(c.firstMs / 1000)
    default: return Math.floor(c.lastMs / 1000)
  }
}

/**
 * Sorts in place, ties by customer index. One key (the UI's case) packs key and index into one
 * Float64Array sort: a JS comparator over ~7k customers costs ~3 ms in Node, several times that on
 * workerd. More keys fall back to the comparator.
 */
function sortCustomers(picked: Customer[], sort: readonly SortSpec[], all: readonly Customer[]) {
  if (sort.length > 1) {
    picked.sort((a, b) => {
      for (const s of sort) {
        const d = sortValue(a, s.field) - sortValue(b, s.field)
        if (d) return s.dir === 'asc' ? d : -d
      }
      return a.index - b.index
    })
    return
  }
  const { field, dir } = sort[0] ?? DEFAULT_CUSTOMER_SORT[0]!
  let max = 0
  for (const c of picked) max = Math.max(max, sortValue(c, field))
  // Keys are integers (ranks, halalas, counts, seconds), so key × n + index is exact below 2^53.
  const n = all.length
  const packed = new Float64Array(picked.length)
  for (let k = 0; k < picked.length; k++) {
    const v = sortValue(picked[k]!, field)
    packed[k] = (dir === 'asc' ? v : max - v) * n + picked[k]!.index
  }
  packed.sort()
  for (let k = 0; k < packed.length; k++) picked[k] = all[packed[k]! % n]!
}

const sortedCache = new WeakMap<Db, Map<string, Int32Array>>()

/**
 * Every customer index sorted by one field (ties by index), built once per field and direction; all
 * ten at startup. Typed arrays only, since this runs cold: name needs no sort (nameRank is already a
 * 0…n−1 permutation), and a descending order comes from the ascending one in a linear pass.
 */
export function customersSortedBy(db: Db, sort: SortSpec): Int32Array {
  let byKey = sortedCache.get(db)
  if (!byKey) sortedCache.set(db, (byKey = new Map()))
  const key = `${sort.field}:${sort.dir}`
  let order = byKey.get(key)
  if (order) return order
  const n = db.customers.length
  const keys = new Float64Array(n)
  for (let k = 0; k < n; k++) keys[k] = sortValue(db.customers[k]!, sort.field)

  if (sort.dir === 'desc') {
    // Key descending, index ascending: the ascending order's equal-key runs, last run first.
    const asc = customersSortedBy(db, { field: sort.field, dir: 'asc' })
    order = new Int32Array(n)
    let out = 0
    for (let hi = n; hi > 0;) {
      let lo = hi - 1
      while (lo > 0 && keys[asc[lo - 1]!] === keys[asc[hi - 1]!]) lo--
      for (let j = lo; j < hi; j++) order[out++] = asc[j]!
      hi = lo
    }
  }
  else if (sort.field === 'name') {
    order = new Int32Array(n)
    for (let k = 0; k < n; k++) order[keys[k]!] = k
  }
  else {
    // Integer keys (halalas, counts, seconds): one native sort of key × n + index.
    const packed = new Float64Array(n)
    for (let k = 0; k < n; k++) packed[k] = keys[k]! * n + k
    packed.sort()
    order = new Int32Array(n)
    for (let k = 0; k < n; k++) order[k] = packed[k]! % n
  }
  byKey.set(key, order)
  return order
}

export function customerList(db: Db, spec: FilterSpec): PagedResult<CustomerListItemDto> {
  // q and segments are about the customer here, not the order (the order search can't match an id).
  const { active, count } = activeCustomers(db, { ...spec, q: undefined, segments: [] })
  const q = spec.q?.trim().toLowerCase()
  const segments = new Set(spec.segments)
  const matches = (c: Customer) => (!segments.size || segments.has(c.segment)) && (!q || c.search.includes(q) || c.id.toLowerCase() === q)
  const sort = (spec.sort.length ? spec.sort : DEFAULT_CUSTOMER_SORT).filter(s => (CUSTOMER_SORT_FIELDS as readonly string[]).includes(s.field))
  const startAt = (spec.page - 1) * spec.pageSize
  const endAt = startAt + spec.pageSize
  let page: Customer[]
  let totalCount: number

  if (sort.length <= 1) {
    // One sort key (the UI's case): walk the presorted order. Without customer filters the total is
    // the active count, so the walk stops at the end of the page.
    const order = customersSortedBy(db, sort[0] ?? DEFAULT_CUSTOMER_SORT[0]!)
    const filtered = segments.size > 0 || !!q
    page = []
    totalCount = 0
    for (let k = 0; k < order.length; k++) {
      const c = db.customers[order[k]!]!
      if (!active[c.index] || (filtered && !matches(c))) continue
      if (totalCount >= startAt && totalCount < endAt) page.push(c)
      totalCount++
      if (!filtered && totalCount >= endAt) {
        totalCount = count
        break
      }
    }
  }
  else {
    const picked = db.customers.filter(c => active[c.index] && matches(c))
    sortCustomers(picked, sort, db.customers)
    page = picked.slice(startAt, endAt)
    totalCount = picked.length
  }
  return {
    items: page.map(c => toCustomerListItem(db, c)),
    page: spec.page,
    pageSize: spec.pageSize,
    totalCount,
    totalPages: Math.ceil(totalCount / spec.pageSize),
  }
}

export function customerSegments(db: Db, spec: FilterSpec): CustomerSegmentDto[] {
  const { active, revenue } = activeCustomers(db, spec)
  const count = new Array<number>(CUSTOMER_SEGMENTS.length).fill(0)
  const ltv = new Array<number>(CUSTOMER_SEGMENTS.length).fill(0)
  const rev = new Array<number>(CUSTOMER_SEGMENTS.length).fill(0)
  let total = 0
  for (const c of db.customers) {
    if (!active[c.index]) continue
    const k = CUSTOMER_SEGMENTS.indexOf(c.segment)
    count[k]!++
    ltv[k]! += c.ltv
    rev[k]! += revenue[c.index]!
    total++
  }
  return CUSTOMER_SEGMENTS.map((segment, k) => ({
    segment,
    customers: count[k]!,
    share: ratio(count[k]!, total),
    avgLtv: averageSar(ltv[k]!, count[k]!),
    revenue: halalasToSar(rev[k]!),
  }))
}

export function customerCohorts(db: Db): CohortRowDto[] {
  return customerIndex(db).cohorts
}

/** Customer id ("C00042") → index, or −1. */
export function customerIndexFromId(db: Db, id: string): number {
  if (!/^C\d{5}$/.test(id)) return -1
  const k = Number(id.slice(1)) - 1
  return k >= 0 && k < db.customers.length ? k : -1
}

export function customerDetail(db: Db, k: number): CustomerDetailDto {
  const c = db.customers[k]!
  const { start, orders } = customerIndex(db)
  const recent: number[] = []
  for (let j = start[k + 1]! - 1; j >= start[k]! && recent.length < RECENT_ORDERS; j--) recent.push(orders[j]!)
  return {
    ...toCustomerListItem(db, c),
    email: c.email,
    favouriteCollection: c.favouriteCollection,
    recentOrders: recent.map(i => toOrderListItem(db, i)),
  }
}

