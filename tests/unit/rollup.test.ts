// The daily rollups answer date-only specs; every other spec scans the orders. Both must give the
// same numbers. Selecting every channel forces the scan while matching exactly the same orders, so
// each endpoint is compared spec ↔ spec + all channels.
import { describe, expect, it } from 'vitest'
import type { FilterSpec } from '#shared/types/filter-spec'
import { BREAKDOWN_DIMENSIONS, CHANNELS, GRANULARITIES, METRICS, SERIES_SPLITS } from '#shared/utils/enum-values'
import { defaultFilterSpec } from '#shared/utils/filter-spec-query'
import { breakdown, couponPerformance, kpiSummary, timeSeries, topProducts } from '../../server/utils/analytics'
import { productDetail, productItems } from '../../server/utils/catalog'
import { customerList, customerSegments } from '../../server/utils/customers'
import type { Customer } from '../../server/utils/hydrate'
import { filterOrders } from '../../server/utils/orders-query'
import { onlyDateFilter } from '../../server/utils/rollup'
import { ANCHOR, fixture } from './fixture'

const base = (patch: Partial<FilterSpec> = {}): FilterSpec => ({ ...defaultFilterSpec({ today: ANCHOR }), ...patch })
const scanned = (spec: FilterSpec): FilterSpec => ({ ...spec, channels: [...CHANNELS] })

const RANGES: [string, Partial<FilterSpec>][] = [
  ['default 30 days', {}],
  ['all time', { from: '2025-06-21', to: ANCHOR }],
  ['12 months vs previous year', { from: '2025-12-21', to: ANCHOR, compare: 'previousYear' }],
  ['90 days vs previous period', { from: '2026-09-22', to: ANCHOR, compare: 'previousPeriod' }],
  ['starts before the data', { from: '2025-01-01', to: '2025-08-31' }],
  ['one day', { from: '2026-11-27', to: '2026-11-27' }],
  ['no comparison', { from: '2026-02-01', to: '2026-04-30', compare: 'none' }],
]

describe('daily rollups ≡ order scan', () => {
  const { db } = fixture()

  it('only date-only specs take the rollups', () => {
    expect(onlyDateFilter(base())).toBe(true)
    expect(onlyDateFilter(scanned(base()))).toBe(false)
    expect(onlyDateFilter(base({ coupon: 'X' }))).toBe(false)
    expect(onlyDateFilter(base({ q: '  ' }))).toBe(true)
    expect(onlyDateFilter(base({ segments: ['vip'] }))).toBe(false)
  })

  for (const [name, patch] of RANGES) {
    describe(name, () => {
      const spec = base(patch)

      it('KPIs', () => {
        expect(kpiSummary(db, spec, true)).toEqual(kpiSummary(db, scanned(spec), true))
      })

      it('time series: every metric, granularity and split', () => {
        for (const granularity of GRANULARITIES) {
          const s = { ...spec, granularity }
          for (const metric of METRICS) expect(timeSeries(db, s, metric)).toEqual(timeSeries(db, scanned(s), metric))
          for (const split of SERIES_SPLITS) expect(timeSeries(db, s, 'revenue', split)).toEqual(timeSeries(db, scanned(s), 'revenue', split))
        }
      })

      it('breakdowns: every dimension and metric', () => {
        for (const by of BREAKDOWN_DIMENSIONS) {
          for (const metric of METRICS) expect(breakdown(db, spec, by, metric)).toEqual(breakdown(db, scanned(spec), by, metric))
        }
      })

      it('top products, product list and detail, coupons', () => {
        expect(topProducts(db, spec, 10)).toEqual(topProducts(db, scanned(spec), 10))
        expect(productItems(db, spec)).toEqual(productItems(db, scanned(spec)))
        for (const k of [0, 3, db.products.length - 1]) expect(productDetail(db, spec, k)).toEqual(productDetail(db, scanned(spec), k))
        expect(couponPerformance(db, spec)).toEqual(couponPerformance(db, scanned(spec)))
      })

      it('customer segments', () => {
        expect(customerSegments(db, spec)).toEqual(customerSegments(db, scanned(spec)))
      })
    })
  }
})

describe('customer list (presorted walk) ≡ filter + full sort', () => {
  const { db } = fixture()
  const key = (c: Customer, field: string) => field === 'name' ? c.nameRank : field === 'ltv' ? c.ltv : field === 'orderCount' ? c.orderCount
    : field === 'firstOrderAt' ? Math.floor(c.firstMs / 1000) : Math.floor(c.lastMs / 1000)

  /** Reference: active customers of the order filter, customer filters, sort (ties by index), page. */
  function reference(spec: FilterSpec) {
    const active = new Set<number>()
    for (const i of filterOrders(db, { ...spec, q: undefined, segments: [] })) active.add(db.orders.customer[i]!)
    const q = spec.q?.trim().toLowerCase()
    const sort = spec.sort.length ? spec.sort : [{ field: 'lastOrderAt', dir: 'desc' as const }]
    const picked = db.customers
      .filter(c => active.has(c.index) && (!spec.segments.length || spec.segments.includes(c.segment)) && (!q || c.search.includes(q) || c.id.toLowerCase() === q))
      .sort((a, b) => {
        for (const s of sort) {
          const d = key(a, s.field) - key(b, s.field)
          if (d) return s.dir === 'asc' ? d : -d
        }
        return a.index - b.index
      })
    const start = (spec.page - 1) * spec.pageSize
    return { ids: picked.slice(start, start + spec.pageSize).map(c => c.id), total: picked.length }
  }

  const cases: [string, Partial<FilterSpec>][] = [
    ['default', {}],
    ['all time, page 3', { from: '2025-06-21', page: 3 }],
    ['all time, last page', { from: '2025-06-21', page: 200, pageSize: 25 }],
    ['name asc', { sort: [{ field: 'name', dir: 'asc' }] }],
    ['ltv desc, all time', { from: '2025-06-21', sort: [{ field: 'ltv', dir: 'desc' }] }],
    ['orderCount asc then lastOrderAt desc', { from: '2025-06-21', sort: [{ field: 'orderCount', dir: 'asc' }, { field: 'lastOrderAt', dir: 'desc' }] }],
    ['VIP segment', { from: '2025-06-21', segments: ['vip'], page: 2 }],
    ['search', { from: '2025-06-21', q: 'al' }],
    ['channel filter', { channels: ['noon'], sort: [{ field: 'firstOrderAt', dir: 'asc' }] }],
    ['range with no orders', { from: '2020-01-01', to: '2020-01-31' }],
  ]
  for (const [name, patch] of cases) {
    it(name, () => {
      const spec = base({ pageSize: 25, ...patch })
      const got = customerList(db, spec)
      const want = reference(spec)
      expect(got.items.map(c => c.id)).toEqual(want.ids)
      expect(got.totalCount).toBe(want.total)
      expect(got.totalPages).toBe(Math.ceil(want.total / spec.pageSize))
    })
  }
})
