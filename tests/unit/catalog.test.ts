import { describe, expect, it } from 'vitest'
import type { FilterSpec } from '#shared/types/filter-spec'
import { defaultFilterSpec } from '#shared/utils/filter-spec-query'
import { breakdown, couponPerformance, kpiSummary } from '../../server/utils/analytics'
import { inventoryAlerts, inventoryList, productDetail, productIndexFromId, productItems, productList } from '../../server/utils/catalog'
import { customerCohorts, customerDetail, customerIndexFromId, customerList, customerSegments } from '../../server/utils/customers'
import { inventoryRows } from '../../server/utils/inventory'
import { filterOrders } from '../../server/utils/orders-query'
import { ANCHOR, fixture } from './fixture'

const base = (patch: Partial<FilterSpec> = {}): FilterSpec => ({ ...defaultFilterSpec({ today: ANCHOR }), ...patch })
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0)

describe('products', () => {
  it('sales add up to the KPI units and the collection breakdown', () => {
    const { db } = fixture()
    const spec = base({ channels: ['noon', 'website'] })
    const items = productItems(db, spec)
    expect(sum(items.map(p => p.unitsSold))).toBe(kpiSummary(db, spec, false).units.value)
    expect(sum(items.map(p => p.revenue))).toBeCloseTo(breakdown(db, spec, 'collection', 'revenue').total, 2)
  })

  it('filters, sorts and pages', () => {
    const { db } = fixture()
    const all = productList(db, base({ pageSize: 100 }), 'en')
    expect(all.totalCount).toBe(db.products.length)
    for (let k = 1; k < all.items.length; k++) expect(all.items[k - 1]!.revenue).toBeGreaterThanOrEqual(all.items[k]!.revenue)
    const kids = productList(db, base({ collections: ['kids'], pageSize: 100 }), 'en')
    expect(kids.items.every(p => p.collection === 'kids')).toBe(true)
    const byName = productList(db, base({ sort: [{ field: 'name', dir: 'asc' }], pageSize: 100 }), 'en').items.map(p => `${p.name.en} ${p.colorway.en}`)
    expect(byName).toEqual([...byName].sort((a, b) => a.localeCompare(b, 'en')))
    const page2 = productList(db, base({ page: 2, pageSize: 5 }), 'en')
    expect(page2.items.map(p => p.id)).toEqual(all.items.slice(5, 10).map(p => p.id))
    expect(productList(db, base({ q: 'navy', pageSize: 100 }), 'en').items.every(p => /navy/i.test(p.colorway.en + p.name.en + p.id))).toBe(true)
  })

  it('stock status follows the inventory rows', () => {
    const { db } = fixture()
    const rows = inventoryRows(db)
    for (const p of productItems(db, base())) {
      const own = rows.filter(r => r.productId === p.id)
      expect(p.totalOnHand).toBe(sum(own.map(r => r.onHand)))
      if (own.every(r => r.status === 'out')) expect(p.stockStatus).toBe('out')
      else if (own.some(r => r.status !== 'ok')) expect(p.stockStatus).toBe('low')
      else expect(p.stockStatus).toBe('ok')
    }
  })

  it('detail: SKUs and a sales series that adds up to the product revenue', () => {
    const { db } = fixture()
    const spec = base()
    const item = productItems(db, spec).find(p => p.unitsSold > 0)!
    const k = productIndexFromId(db, item.id)
    const detail = productDetail(db, spec, k)
    // The detail's single pass agrees with the list's all-products pass.
    expect(detail.unitsSold).toBe(item.unitsSold)
    expect(detail.revenue).toBeCloseTo(item.revenue, 2)
    expect(detail.skus.length).toBe(detail.skuCount)
    expect(detail.salesSeries).toHaveLength(30)
    expect(sum(detail.salesSeries.map(p => p.value))).toBeCloseTo(detail.revenue, 2)
    expect(productIndexFromId(db, 'nope')).toBe(-1)
  })
})

describe('inventory', () => {
  it('filters by warehouse and status, most urgent first', () => {
    const { db } = fixture()
    const res = inventoryList(db, base({ warehouses: ['JED'], stockStatuses: ['low', 'out'], pageSize: 100 }), 'en')
    expect(res.items.length).toBeGreaterThan(0)
    expect(res.items.every(r => r.warehouseId === 'JED' && r.status !== 'ok')).toBe(true)
    const rank = { out: 2, low: 1, ok: 0 }
    for (let k = 1; k < res.items.length; k++) expect(rank[res.items[k - 1]!.status]).toBeGreaterThanOrEqual(rank[res.items[k]!.status])
    expect(inventoryList(db, base({ pageSize: 100 }), 'en').totalCount).toBe(inventoryRows(db).length)
  })

  it('alerts are every low/out row', () => {
    const { db } = fixture()
    expect(inventoryAlerts(db).length).toBe(inventoryRows(db).filter(r => r.status !== 'ok').length)
    expect(inventoryAlerts(db)[0]!.status).toBe('out')
  })
})

describe('customers', () => {
  it('lists the customers with a matching order, and segments add up', () => {
    const { db } = fixture()
    const spec = base({ regions: ['SA-01'] })
    const expected = new Set(Array.from(filterOrders(db, spec), i => db.orders.customer[i]))
    const list = customerList(db, spec)
    expect(list.totalCount).toBe(expected.size)
    const segments = customerSegments(db, spec)
    expect(sum(segments.map(s => s.customers))).toBe(expected.size)
    expect(sum(segments.map(s => s.share))).toBeCloseTo(1, 3)
    expect(sum(segments.map(s => s.revenue))).toBeCloseTo(kpiSummary(db, spec, false).revenue.value, 2)
    for (let k = 1; k < list.items.length; k++) expect(list.items[k - 1]!.lastOrderAt >= list.items[k]!.lastOrderAt).toBe(true)
    // The segment filter narrows the list to the segment card's count.
    for (const s of segments) {
      const only = customerList(db, { ...spec, segments: [s.segment] })
      expect(only.totalCount).toBe(s.customers)
      expect(only.items.every(c => c.segment === s.segment)).toBe(true)
    }
  })

  it('packed single-key sorts match a reference comparator', () => {
    const { db } = fixture()
    const spec = base({ from: '2026-06-01', pageSize: 100 })
    const all = customerList(db, { ...spec, pageSize: 100_000 }).items
    const value = (c: (typeof all)[number], field: string): number | string =>
      field === 'name' ? 0 : field === 'ltv' ? c.ltv : field === 'orderCount' ? c.orderCount : field === 'firstOrderAt' ? c.firstOrderAt : c.lastOrderAt
    for (const field of ['ltv', 'orderCount', 'firstOrderAt', 'lastOrderAt']) {
      for (const dir of ['asc', 'desc'] as const) {
        const page = customerList(db, { ...spec, sort: [{ field, dir }] }).items
        const ref = [...all].sort((a, b) => {
          const x = value(a, field)
          const y = value(b, field)
          const d = x < y ? -1 : x > y ? 1 : 0
          return (dir === 'asc' ? d : -d) || a.id.localeCompare(b.id)
        }).slice(0, 100)
        expect(page.map(c => c.id), `${field} ${dir}`).toEqual(ref.map(c => c.id))
      }
    }
  })

  it('sorts by LTV and searches by name', () => {
    const { db } = fixture()
    const byLtv = customerList(db, base({ from: '2026-01-01', sort: [{ field: 'ltv', dir: 'desc' }], pageSize: 50 })).items
    for (let k = 1; k < byLtv.length; k++) expect(byLtv[k - 1]!.ltv).toBeGreaterThanOrEqual(byLtv[k]!.ltv)
    const name = byLtv[3]!.name
    expect(customerList(db, base({ from: '2026-01-01', q: name })).items.some(c => c.name === name)).toBe(true)
    // Regression: the id search used to go through the order search too, which never matches an id.
    const id = byLtv[5]!.id
    expect(customerList(db, base({ from: '2026-01-01', q: id })).items.map(c => c.id)).toEqual([id])
  })

  it('detail has the latest orders of that customer, newest first', () => {
    const { db } = fixture()
    const top = customerList(db, base({ sort: [{ field: 'orderCount', dir: 'desc' }] })).items[0]!
    const detail = customerDetail(db, customerIndexFromId(db, top.id))
    expect(detail.recentOrders.length).toBe(Math.min(10, top.orderCount))
    expect(detail.recentOrders.every(o => o.customerId === top.id)).toBe(true)
    for (let k = 1; k < detail.recentOrders.length; k++) expect(detail.recentOrders[k - 1]!.createdAt >= detail.recentOrders[k]!.createdAt).toBe(true)
    expect(customerIndexFromId(db, 'C99999')).toBe(-1)
  })

  it('cohorts: 12 months, month 0 is everyone, later months shrink to the anchor', () => {
    const { db } = fixture()
    const cohorts = customerCohorts(db)
    expect(cohorts).toHaveLength(12)
    expect(cohorts.at(-1)!.cohort).toBe(ANCHOR.slice(0, 7))
    cohorts.forEach((c, k) => {
      expect(c.retention).toHaveLength(12 - k)
      if (c.size) expect(c.retention[0]).toBe(1)
      for (const r of c.retention.slice(1)) expect(r).toBeLessThan(1)
    })
  })
})

describe('coupons', () => {
  it('count every coupon order in the range', () => {
    const { db } = fixture()
    const spec = base({ from: '2026-01-01', pageSize: 100 })
    const res = couponPerformance(db, spec)
    const expected = Array.from(filterOrders(db, spec)).filter(i => db.orders.coupon[i]! >= 0).length
    expect(sum(res.items.map(c => c.orders))).toBe(expected)
    for (let k = 1; k < res.items.length; k++) expect(res.items[k - 1]!.revenue).toBeGreaterThanOrEqual(res.items[k]!.revenue)
  })
})
