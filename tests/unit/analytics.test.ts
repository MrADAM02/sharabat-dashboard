import { describe, expect, it } from 'vitest'
import type { FilterSpec } from '#shared/types/filter-spec'
import { defaultFilterSpec } from '#shared/utils/filter-spec-query'
import { sarToHalalas, vatIncluded } from '#shared/utils/money'
import { dayOfWeek, isoDateToDay, riyadhDay, dayToIsoDate } from '#shared/utils/riyadh-time'
import { activityCutoff, activityFeed } from '../../server/utils/activity'
import { changePct } from '../../shared/utils/change-pct'
import { breakdown, compareRangeOf, kpiSummary, timeSeries, topProducts } from '../../server/utils/analytics'
import { inventoryRows } from '../../server/utils/inventory'
import { toOrderDetail } from '../../server/utils/order-dto'
import { filterOrders } from '../../server/utils/orders-query'
import { autoGranularity } from '#shared/utils/granularity'
import { ANCHOR, fixture } from './fixture'

const base = (patch: Partial<FilterSpec> = {}): FilterSpec => ({ ...defaultFilterSpec({ today: ANCHOR }), ...patch })
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0)

const SPECS: [string, Partial<FilterSpec>][] = [
  ['default 30 days', {}],
  ['12 months, previous year, two channels', { from: '2025-12-21', to: ANCHOR, compare: 'previousYear', channels: ['noon', 'salla'] }],
  ['kids collection, back to school (line level)', { from: '2026-08-01', to: '2026-09-15', collections: ['kids'] }],
  ['gift boxes in Riyadh region', { from: '2026-01-01', to: '2026-06-30', packTypes: ['giftBox'], regions: ['SA-01'] }],
]

describe('cross-widget totals', () => {
  it.each(SPECS)('KPI = Σ series = Σ channel breakdown: %s', (_, patch) => {
    const { db } = fixture()
    const spec = base(patch)
    const kpi = kpiSummary(db, spec, true)
    for (const metric of ['revenue', 'orders', 'units', 'newCustomers'] as const) {
      const series = timeSeries(db, spec, metric)
      const channels = breakdown(db, spec, 'channel', metric)
      const kpiValue = kpi[metric].value
      expect(sum(series.series[0]!.points.map(p => p.value))).toBeCloseTo(kpiValue, 2)
      expect(channels.total).toBeCloseTo(kpiValue, 2)
      expect(sum(channels.rows.map(r => r.value))).toBeCloseTo(kpiValue, 2)
      // Split series add up to the same total.
      const split = timeSeries(db, spec, metric, 'paymentMethod')
      expect(sum(split.series.flatMap(s => s.points.map(p => p.value)))).toBeCloseTo(kpiValue, 2)
    }
    // Ratios use the same totals.
    expect(kpi.aov.value).toBeCloseTo(kpi.orders.value ? kpi.revenue.value / kpi.orders.value : 0, 1)
    expect(breakdown(db, spec, 'channel', 'aov').total).toBeCloseTo(kpi.aov.value, 2)
    expect(breakdown(db, spec, 'channel', 'returnRate').total).toBeCloseTo(kpi.returnRate.value, 4)
  })

  it('Σ top products (all) = Σ collection breakdown = goods revenue', () => {
    const { db } = fixture()
    const spec = base()
    const products = topProducts(db, spec, 50)
    const collections = breakdown(db, spec, 'collection', 'revenue')
    expect(sum(products.map(p => p.revenue))).toBeCloseTo(collections.total, 2)
    for (let k = 1; k < products.length; k++) expect(products[k - 1]!.revenue).toBeGreaterThanOrEqual(products[k]!.revenue)
  })

  it('shares of an additive breakdown add up to 1', () => {
    const { db } = fixture()
    const b = breakdown(db, base({ from: '2026-06-01' }), 'city', 'revenue')
    expect(sum(b.rows.map(r => r.share))).toBeCloseTo(1, 3)
    for (let k = 1; k < b.rows.length; k++) expect(b.rows[k - 1]!.value).toBeGreaterThanOrEqual(b.rows[k]!.value)
  })
})

describe('KPIs against a brute-force reference over order DTOs', () => {
  it.each(SPECS)('%s', (_, patch) => {
    const { db } = fixture()
    const spec = base(patch)
    const kpi = kpiSummary(db, spec, true)
    let revenue = 0
    let orders = 0
    let units = 0
    let returned = 0
    let newCustomers = 0
    const lineLevel = spec.collections.length > 0 || spec.packTypes.length > 0
    for (const i of filterOrders(db, spec)) {
      const dto = toOrderDetail(db, i)
      orders++
      if (dto.status === 'returned') returned++
      const customer = db.customers[db.orders.customer[i]!]!
      if (customer.firstMs === db.orders.createdMs[i]) newCustomers++
      if (!lineLevel) {
        revenue += sarToHalalas(dto.total)
        units += dto.itemCount
        continue
      }
      const subtotal = sarToHalalas(dto.subtotal)
      const goods = subtotal - sarToHalalas(dto.discount)
      for (const it of dto.items) {
        if (spec.collections.length && !spec.collections.includes(it.collection)) continue
        if (spec.packTypes.length && !spec.packTypes.includes(it.packType)) continue
        revenue += Math.round((sarToHalalas(it.lineTotal) * goods) / subtotal)
        units += it.quantity
      }
    }
    expect(kpi.revenue.value).toBeCloseTo(revenue / 100, 2)
    expect(kpi.orders.value).toBe(orders)
    expect(kpi.units.value).toBe(units)
    expect(kpi.newCustomers.value).toBe(newCustomers)
    expect(kpi.returnRate.value).toBeCloseTo(orders ? returned / orders : 0, 4)
  })

  it('gross margin = profit / goods ex VAT, and only with finance', () => {
    const { db } = fixture()
    const spec = base()
    let profit = 0
    let net = 0
    for (const i of filterOrders(db, spec)) {
      profit += db.orders.grossProfit[i]!
      const goods = db.orders.subtotal[i]! - db.orders.discount[i]!
      net += goods - vatIncluded(goods)
    }
    expect(kpiSummary(db, spec, true).grossMargin!.value).toBeCloseTo(profit / net, 4)
    expect(kpiSummary(db, spec, false).grossMargin).toBeUndefined()
  })
})

describe('compare ranges', () => {
  it('previous period has the same length and ends the day before', () => {
    expect(compareRangeOf({ from: '2026-12-01', to: '2026-12-20' }, 'previousPeriod')).toEqual({ from: '2026-11-11', to: '2026-11-30' })
    expect(compareRangeOf({ from: '2026-12-20', to: '2026-12-20' }, 'previousPeriod')).toEqual({ from: '2026-12-19', to: '2026-12-19' })
  })

  it('previous year keeps the calendar dates (29 Feb → 28 Feb)', () => {
    expect(compareRangeOf({ from: '2024-02-29', to: '2024-03-31' }, 'previousYear')).toEqual({ from: '2023-02-28', to: '2023-03-31' })
    expect(compareRangeOf({ from: '2026-01-01', to: '2026-01-31' }, 'none')).toBeNull()
  })

  it('reports previous values only when the compare range is inside the data', () => {
    const { db } = fixture()
    const inside = kpiSummary(db, base({ compare: 'previousYear' }), false)
    expect(inside.revenue.previous).not.toBeNull()
    expect(inside.revenue.changePct).toBe(changePct(inside.revenue.value, inside.revenue.previous))
    const outside = kpiSummary(db, base({ from: '2025-12-21', compare: 'previousYear' }), false)
    expect(outside.compareRange).toEqual({ from: '2024-12-21', to: '2025-12-20' })
    expect(outside.revenue.previous).toBeNull()
    expect(outside.revenue.changePct).toBeNull()
    expect(timeSeries(db, base({ from: '2025-12-21', compare: 'previousYear' }), 'revenue').previous).toBeUndefined()
  })

  it('changePct is a 1 dp percentage, null against zero', () => {
    expect(changePct(112.5, 100)).toBe(12.5)
    expect(changePct(50, 200)).toBe(-75)
    expect(changePct(5, 0)).toBeNull()
    expect(changePct(5, null)).toBeNull()
  })
})

describe('time series buckets', () => {
  it('picks day / week / month from the range length', () => {
    expect(autoGranularity({ from: '2026-10-01', to: '2026-12-31' })).toBe('day') // 92 days
    expect(autoGranularity({ from: '2026-01-01', to: '2026-12-31' })).toBe('week')
    expect(autoGranularity({ from: '2025-06-01', to: '2026-12-31' })).toBe('month')
  })

  it('weeks start on Sunday and months on the 1st; previous points are index-aligned', () => {
    const { db } = fixture()
    const weekly = timeSeries(db, base({ from: '2026-01-01', to: '2026-03-31' , granularity: 'week' }), 'orders')
    for (const p of weekly.series[0]!.points) expect(dayOfWeek(isoDateToDay(p.bucket))).toBe(0)
    const monthly = timeSeries(db, base({ from: '2026-01-15', to: '2026-06-10', granularity: 'month' }), 'orders')
    expect(monthly.series[0]!.points.map(p => p.bucket)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01'])
    const daily = timeSeries(db, base(), 'revenue')
    expect(daily.series[0]!.points).toHaveLength(30)
    expect(daily.previous).toHaveLength(30)
    expect(daily.previous![29]!.bucket).toBe(dayToIsoDate(isoDateToDay(daily.series[0]!.points[0]!.bucket) - 1))
  })

  it('buckets by Riyadh day (an order at 21:30Z belongs to the next day)', () => {
    const { db } = fixture()
    const i = filterOrders(db, base()).find(k => new Date(db.orders.createdMs[k]!).getUTCHours() >= 21)!
    const day = dayToIsoDate(riyadhDay(db.orders.createdMs[i]!))
    expect(day > new Date(db.orders.createdMs[i]!).toISOString().slice(0, 10)).toBe(true)
    const one = timeSeries(db, base({ from: day, to: day }), 'orders')
    expect(one.series[0]!.points).toEqual([{ bucket: day, value: filterOrders(db, base({ from: day, to: day })).length }])
  })
})

describe('activity feed', () => {
  it('is newest first, never after the cutoff, and has stock.low only with inventory', () => {
    const { db } = fixture()
    const nowMs = Date.parse(`${ANCHOR}T12:00:00+03:00`)
    const cutoff = activityCutoff(db, nowMs)
    expect(cutoff).toBe(nowMs)
    const feed = activityFeed(db, { limit: 50, nowMs, inventory: true })
    expect(feed).toHaveLength(50)
    for (let k = 1; k < feed.length; k++) expect(feed[k - 1]!.at >= feed[k]!.at).toBe(true)
    for (const e of feed) expect(Date.parse(e.at)).toBeLessThanOrEqual(cutoff)
    expect(new Set(feed.map(e => e.id)).size).toBe(feed.length)
    expect(feed.some(e => e.type === 'order.shipped')).toBe(true)
    expect(activityFeed(db, { limit: 50, nowMs, inventory: false }).some(e => e.type === 'stock.low')).toBe(false)
  })

  it('caps "now" at the end of the dataset', () => {
    const { db } = fixture()
    expect(activityCutoff(db, Date.parse('2030-01-01T00:00:00Z'))).toBe(Date.parse(`${ANCHOR}T23:59:59.999+03:00`))
  })

  it('inventory rows derive status and days of cover', () => {
    const rows = inventoryRows(fixture().db)
    for (const r of rows) {
      expect(r.available).toBe(r.onHand - r.reserved)
      expect(r.status).toBe(r.available <= 0 ? 'out' : r.available <= r.reorderLevel ? 'low' : 'ok')
    }
    expect(rows.some(r => r.status === 'low')).toBe(true)
  })
})
