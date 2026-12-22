// Realtime layer: the hub works with any RealtimeTransport (a fake here, the simulator in the app,
// SignalR later) without consumer changes; the simulator is deterministic and keeps redaction;
// live orders fold into the KPIs only when they match the filters.
import { describe, expect, it } from 'vitest'
import type { KpiSummaryDto } from '#shared/types/dto/analytics'
import type { OrderListItemDto } from '#shared/types/dto/orders'
import type { FilterSpec } from '#shared/types/filter-spec'
import type { RealtimeEvent } from '#shared/types/realtime'
import { parseFilterSpec } from '#shared/utils/filter-spec-query'
import { redact } from '../../server/utils/redact'
import { activityFeed } from '../../server/utils/activity'
import { inventoryRows } from '../../server/utils/inventory'
import { ROLE_PERMISSIONS } from '#shared/utils/permissions'
import { createRealtimeHub, type RealtimeHub } from '~/realtime/hub'
import { addLiveOrder, applyLiveTotals, emptyLiveTotals, orderInSpec } from '~/realtime/live-kpis'
import { createEventSource, createSimulator, type SimulatorClock, type SimulatorPool } from '~/realtime/simulator'
import { createEmitter, type RealtimeTransport } from '~/realtime/transport'
import { ANCHOR, fixture } from './fixture'

const NOW = Date.parse(`${ANCHOR}T18:00:00Z`)

/** A transport the test pushes events through by hand. */
function fakeTransport() {
  const emitter = createEmitter()
  let started = 0
  const transport: RealtimeTransport & { push: (e: RealtimeEvent) => void, started: () => number } = {
    start: async () => { started++ },
    stop: async () => {},
    on: emitter.on,
    off: emitter.off,
    push: emitter.emit,
    started: () => started,
  }
  return transport
}

/** A manual clock: timers run only when the test advances time. */
function manualClock() {
  let now = NOW
  let timers: { at: number, fn: () => void, id: number }[] = []
  let ids = 0
  const clock: SimulatorClock & { advance: (ms: number) => void } = {
    now: () => now,
    setTimeout: (fn, ms) => {
      const id = ++ids
      timers.push({ at: now + ms, fn, id })
      return id
    },
    clearTimeout: id => (timers = timers.filter(t => t.id !== id)),
    advance(ms) {
      const end = now + ms
      for (;;) {
        timers.sort((a, b) => a.at - b.at)
        const next = timers[0]
        if (!next || next.at > end) break
        timers.shift()
        now = next.at
        next.fn()
      }
      now = end
    },
  }
  return clock
}

function pool(role: keyof typeof ROLE_PERMISSIONS = 'admin'): SimulatorPool {
  const { db } = fixture()
  const permissions = ROLE_PERMISSIONS[role]
  const inventory = permissions.includes('inventory.read')
  const feed = redact(activityFeed(db, { limit: 50, nowMs: NOW, inventory }), permissions)
  return {
    orders: feed.flatMap(e => (e.type === 'order.created' ? [e.data] : [])),
    stock: inventory ? redact(inventoryRows(db).filter(r => r.status !== 'ok'), permissions) : [],
    carriers: {},
  }
}

/** What a page does with useRealtime(): count orders and keep the feed. Knows nothing of transports. */
function consumer(hub: RealtimeHub) {
  const seen: string[] = []
  let revenue = 0
  hub.on('order.created', (e) => {
    seen.push(e.data.number)
    revenue += e.data.total
  })
  return { seen, revenue: () => revenue }
}

const order = (patch: Partial<OrderListItemDto> = {}): OrderListItemDto => ({
  id: '900001', number: 'SH-900001', createdAt: `${ANCHOR}T18:00:00Z`, status: 'paid', channel: 'noon', paymentMethod: 'mada',
  customerId: 'c1', customerName: 'Test', city: 'riyadh', regionCode: 'SA-01', itemCount: 3,
  subtotal: 100, discount: 0, shipping: 25, vat: 16.3, total: 125,
  ...patch,
})
const created = (data: OrderListItemDto): RealtimeEvent => ({ type: 'order.created', id: `order.created:${data.id}`, at: data.createdAt, data })

describe('realtime hub', () => {
  it('delivers events from a fake transport to the same consumer code', async () => {
    const transport = fakeTransport()
    const hub = createRealtimeHub(transport)
    const page = consumer(hub)
    await hub.start()
    transport.push(created(order()))
    transport.push(created(order({ id: '900002', number: 'SH-900002', total: 75 })))
    expect(page.seen).toEqual(['SH-900001', 'SH-900002'])
    expect(page.revenue()).toBe(200)
    expect(hub.events.value.map(e => e.id)).toEqual(['order.created:900002', 'order.created:900001'])
  })

  it('drops events while paused and filters what the user may not see', async () => {
    const transport = fakeTransport()
    const hub = createRealtimeHub(transport, { accepts: e => e.type !== 'stock.low' })
    const page = consumer(hub)
    transport.push(created(order()))
    expect(page.seen).toEqual([])
    await hub.start()
    const stock = inventoryRows(fixture().db).find(r => r.status === 'low')!
    transport.push({ type: 'stock.low', id: 's1', at: `${ANCHOR}T18:00:00Z`, data: stock })
    expect(hub.events.value).toEqual([])
    await hub.toggle()
    expect(hub.isLive.value).toBe(false)
    transport.push(created(order()))
    expect(page.seen).toEqual([])
  })

  it('holds events back while hidden and delivers them as one batch', async () => {
    const transport = fakeTransport()
    let hidden = true
    const hub = createRealtimeHub(transport, { isHidden: () => hidden })
    const batches: boolean[] = []
    hub.on('order.created', (_e, meta) => batches.push(meta.batched))
    await hub.start()
    transport.push(created(order()))
    transport.push(created(order({ id: '900002' })))
    expect(batches).toEqual([])
    hidden = false
    hub.flush()
    expect(batches).toEqual([true, true])
    expect(hub.events.value[0]!.id).toBe('order.created:900002')
  })

  it('keeps a bounded buffer and unsubscribes cleanly', async () => {
    const transport = fakeTransport()
    const hub = createRealtimeHub(transport, { bufferSize: 3 })
    const page = consumer(hub)
    const off = hub.on('order.created', () => { throw new Error('unsubscribed handler called') })
    off()
    await hub.start()
    for (let i = 0; i < 5; i++) transport.push(created(order({ id: String(i), number: `SH-${i}` })))
    expect(hub.events.value.map(e => e.id)).toEqual(['order.created:4', 'order.created:3', 'order.created:2'])
    expect(page.seen).toHaveLength(5)
    await hub.dispose()
    transport.push(created(order()))
    expect(page.seen).toHaveLength(5)
  })

  it('runs the same consumer on the simulator (no consumer changes to swap transports)', async () => {
    const clock = manualClock()
    const hub = createRealtimeHub(createSimulator({ loadPool: async () => pool(), clock, seed: 7 }))
    const page = consumer(hub)
    await hub.start()
    clock.advance(10 * 60_000)
    expect(page.seen.length).toBeGreaterThan(50)
    await hub.stop()
    const count = page.seen.length
    clock.advance(10 * 60_000)
    expect(page.seen.length).toBe(count)
  })
})

describe('simulator', () => {
  const run = (seed: number, n: number, p = pool()) => {
    const source = createEventSource(p, seed)
    return Array.from({ length: n }, (_, i) => source.next(NOW + i * 5_000)!)
  }

  it('is deterministic for a seed', () => {
    expect(run(42, 200)).toEqual(run(42, 200))
    expect(run(42, 50)).not.toEqual(run(43, 50))
  })

  it('averages about one event every 5 seconds', () => {
    const source = createEventSource(pool(), 1)
    const gaps = Array.from({ length: 4000 }, () => source.gap(5_000))
    const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length
    expect(mean).toBeGreaterThan(4_500)
    expect(mean).toBeLessThan(5_500)
  })

  it('emits all three event types with consistent payloads', () => {
    const events = run(3, 400)
    const types = new Set(events.map(e => e.type))
    expect(types).toEqual(new Set(['order.created', 'order.shipped', 'stock.low']))
    const numbers = events.flatMap(e => (e.type === 'order.created' ? [Number(e.data.number.slice(3))] : []))
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
    expect(new Set(events.map(e => e.id)).size).toBe(events.length)
    for (const e of events) {
      if (e.type === 'stock.low') expect(e.data.available).toBeGreaterThanOrEqual(0)
      if (e.type === 'order.created') expect(e.data.status).toBe(e.data.paymentMethod === 'cod' ? 'pending' : 'paid')
    }
  })

  it('keeps the role\'s redaction: no finance fields for marketing, no stock events for marketing', () => {
    const events = run(5, 300, pool('marketing'))
    expect(events.some(e => e.type === 'stock.low')).toBe(false)
    for (const e of events) {
      if (e.type === 'order.created') {
        expect(e.data).not.toHaveProperty('costTotal')
        expect(e.data).not.toHaveProperty('grossProfit')
      }
    }
    const admin = run(5, 50, pool('admin')).find(e => e.type === 'order.created')!
    expect(admin.data).toHaveProperty('grossProfit')
  })
})

describe('live KPIs', () => {
  const ctx = { today: ANCHOR }
  const spec = (query: Record<string, string | string[]> = {}): FilterSpec => parseFilterSpec(query, ctx).spec

  it('matches orders against the active filters', () => {
    expect(orderInSpec(order(), spec(), ANCHOR)).toBe(true)
    expect(orderInSpec(order(), spec({ channels: 'noon' }), ANCHOR)).toBe(true)
    expect(orderInSpec(order(), spec({ channels: 'salla' }), ANCHOR)).toBe(false)
    expect(orderInSpec(order(), spec({ regions: 'SA-02' }), ANCHOR)).toBe(false)
    // No line items on the event, so product-dimension filters can't be matched.
    expect(orderInSpec(order(), spec({ collections: 'kids' }), ANCHOR)).toBe(false)
    // A range that ends before "today" never grows.
    expect(orderInSpec(order(), spec({ from: '2026-11-01', to: '2026-11-30' }), ANCHOR)).toBe(false)
  })

  it('adds live orders to revenue, orders, units and AOV', () => {
    const value = (v: number, previous: number | null = null) => ({ value: v, previous, changePct: null })
    const base = {
      range: { from: '2026-11-21', to: ANCHOR }, compareRange: null,
      revenue: value(1000, 800), orders: value(10), aov: value(100), units: value(30),
      newCustomers: value(4), returnRate: value(0.05),
    } satisfies KpiSummaryDto
    expect(applyLiveTotals(base, emptyLiveTotals())).toBe(base)
    const totals = addLiveOrder(addLiveOrder(emptyLiveTotals(), order({ total: 150, itemCount: 2 })), order({ total: 50, itemCount: 1 }))
    const next = applyLiveTotals(base, totals)
    expect(next.revenue).toEqual({ value: 1200, previous: 800, changePct: 50 })
    expect(next.orders.value).toBe(12)
    expect(next.units.value).toBe(33)
    expect(next.aov.value).toBe(100)
    expect(next.newCustomers).toBe(base.newCustomers)
  })
})
