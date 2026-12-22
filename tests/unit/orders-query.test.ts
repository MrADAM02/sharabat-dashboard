import { describe, expect, it } from 'vitest'
import type { FilterSpec, SortSpec } from '#shared/types/filter-spec'
import { defaultFilterSpec } from '#shared/utils/filter-spec-query'
import { dayToIsoDate, riyadhDay } from '#shared/utils/riyadh-time'
import { toOrderDetail, toOrderListItem } from '../../server/utils/order-dto'
import { countByStatus, filterOrders, paginate, sortOrders } from '../../server/utils/orders-query'
import { ANCHOR, fixture } from './fixture'

const base = (patch: Partial<FilterSpec> = {}): FilterSpec => ({ ...defaultFilterSpec({ today: ANCHOR }), ...patch })

/** Brute force over DTOs: the reference the engine must agree with. */
function naive(spec: FilterSpec) {
  const { db } = fixture()
  const out: number[] = []
  for (let i = 0; i < db.orders.count; i++) {
    const dto = toOrderDetail(db, i)
    const day = dayToIsoDate(riyadhDay(Date.parse(dto.createdAt)))
    if (day < spec.from || day > spec.to) continue
    if (spec.channels.length && !spec.channels.includes(dto.channel)) continue
    if (spec.statuses.length && !spec.statuses.includes(dto.status)) continue
    if (spec.paymentMethods.length && !spec.paymentMethods.includes(dto.paymentMethod)) continue
    if (spec.cities.length && !spec.cities.includes(dto.city)) continue
    if (spec.regions.length && !spec.regions.includes(dto.regionCode)) continue
    const lineOk = (it: (typeof dto.items)[number]) =>
      (!spec.collections.length || spec.collections.includes(it.collection)) && (!spec.packTypes.length || spec.packTypes.includes(it.packType))
    if (!dto.items.some(lineOk)) continue
    if (spec.coupon && dto.couponCode !== spec.coupon) continue
    if (spec.segments.length && !spec.segments.includes(db.customers[db.orders.customer[i]!]!.segment)) continue
    out.push(i)
  }
  return out
}

describe('orders query engine', () => {
  const cases: [string, Partial<FilterSpec>][] = [
    ['default 30 days', {}],
    ['full window', { from: '2025-06-21', to: ANCHOR }],
    ['channels + statuses', { channels: ['noon', 'amazon'], statuses: ['delivered', 'returned'] }],
    ['payment + city', { from: '2026-01-01', to: '2026-06-30', paymentMethods: ['cod'], cities: ['jeddah', 'makkah'] }],
    ['region + collection', { from: '2026-08-01', to: '2026-09-10', regions: ['SA-04'], collections: ['kids'] }],
    ['gift boxes in Ramadan', { from: '2026-02-18', to: '2026-03-19', packTypes: ['giftBox'] }],
    ['classic 3-packs (one line matches both)', { from: '2026-06-01', to: '2026-09-30', collections: ['classic'], packTypes: ['pack3'] }],
    ['coupon', { from: '2026-11-01', to: '2026-11-30', coupon: 'WHITEFRIDAY26' }],
    ['segment', { segments: ['vip'] }],
    ['unknown city matches nothing', { cities: ['atlantis'] }],
    ['single day', { from: '2026-11-27', to: '2026-11-27' }],
  ]
  it.each(cases)('filters like the brute-force reference: %s', (_name, patch) => {
    const spec = base(patch)
    expect(Array.from(filterOrders(fixture().db, spec))).toEqual(naive(spec))
  })

  it('treats the date range as inclusive Riyadh days (orders after 21:00Z belong to the next day)', () => {
    const { db } = fixture()
    const idx = filterOrders(db, base({ from: '2026-12-01', to: '2026-12-01' }))
    expect(idx.length).toBeGreaterThan(0)
    for (const i of idx) {
      const ms = db.orders.createdMs[i]!
      expect(ms).toBeGreaterThanOrEqual(Date.parse('2026-11-30T21:00:00Z'))
      expect(ms).toBeLessThan(Date.parse('2026-12-01T21:00:00Z'))
    }
  })

  it('searches by order number and customer name', () => {
    const { db } = fixture()
    const target = toOrderListItem(db, filterOrders(db, base())[5]!)
    expect(Array.from(filterOrders(db, base({ q: target.number }))).map(i => toOrderListItem(db, i).id)).toEqual([target.id])
    const byName = filterOrders(db, base({ q: target.customerName }))
    expect(Array.from(byName).every(i => toOrderListItem(db, i).customerName.includes(target.customerName))).toBe(true)
  })

  it('sorts by total, then newest first on ties', () => {
    const { db } = fixture()
    const sorted = Array.from(sortOrders(db, filterOrders(db, base()), [{ field: 'total', dir: 'desc' }]))
    for (let k = 1; k < sorted.length; k++) {
      const a = db.orders.total[sorted[k - 1]!]!
      const b = db.orders.total[sorted[k]!]!
      expect(a > b || (a === b && sorted[k - 1]! > sorted[k]!)).toBe(true)
    }
  })

  it.each([
    [[{ field: 'customerName', dir: 'asc' }, { field: 'total', dir: 'desc' }]],
    [[{ field: 'status', dir: 'desc' }, { field: 'city', dir: 'asc' }]],
    [[{ field: 'channel', dir: 'asc' }, { field: 'itemCount', dir: 'desc' }, { field: 'createdAt', dir: 'asc' }]],
    [[{ field: 'city', dir: 'desc' }]],
  ] as SortSpec[][][])('multi-key sort %j matches a reference comparator', (sort) => {
    const { db } = fixture()
    const idx = filterOrders(db, base({ from: '2026-01-01', to: '2026-12-20' }))
    const value = (field: string, i: number): number => {
      const o = db.orders
      return field === 'total' ? o.total[i]! : field === 'itemCount' ? o.units[i]! : field === 'status' ? o.status[i]!
        : field === 'channel' ? o.channel[i]! : field === 'city' ? o.city[i]! : field === 'customerName' ? o.nameRank[i]! : i
    }
    const expected = Array.from(idx).sort((a, b) => {
      for (const s of sort) {
        const d = value(s.field, a) - value(s.field, b)
        if (d) return s.dir === 'asc' ? d : -d
      }
      return b - a
    })
    expect(Array.from(sortOrders(db, idx, sort))).toEqual(expected)
  })

  it('defaults to newest first and supports ascending time', () => {
    const { db } = fixture()
    const idx = filterOrders(db, base())
    expect(sortOrders(db, idx, [])[0]).toBe(idx[idx.length - 1])
    expect(sortOrders(db, idx, [{ field: 'createdAt', dir: 'asc' }])[0]).toBe(idx[0])
  })

  it('pages 1-based and reports totals', () => {
    const { db } = fixture()
    const idx = sortOrders(db, filterOrders(db, base()), [])
    const p2 = paginate(idx, 2, 25, i => i)
    expect(p2.items).toEqual(Array.from(idx.subarray(25, 50)))
    expect(p2.totalCount).toBe(idx.length)
    expect(p2.totalPages).toBe(Math.ceil(idx.length / 25))
    expect(paginate(idx, p2.totalPages + 1, 25, i => i).items).toEqual([])
  })

  it('status counts ignore the status filter and add up to the total', () => {
    const { db } = fixture()
    const spec = base({ statuses: ['returned'], channels: ['noon'] })
    const counts = countByStatus(db, filterOrders(db, spec, { ignoreStatuses: true }))
    const all = filterOrders(db, base({ channels: ['noon'] })).length
    expect(Object.values(counts).reduce((s, v) => s + v, 0)).toBe(all)
    expect(counts.returned).toBe(filterOrders(db, spec).length)
  })

  it('derives consistent money: total = subtotal − discount + shipping', () => {
    const { db } = fixture()
    for (const i of filterOrders(db, base())) {
      const o = toOrderListItem(db, i)
      expect(Math.round((o.subtotal - o.discount + o.shipping) * 100)).toBe(Math.round(o.total * 100))
      expect(o.shipping === 0 || o.subtotal - o.discount < 199).toBe(true)
    }
  })
})
