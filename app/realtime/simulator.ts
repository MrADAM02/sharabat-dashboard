// Client-side stand-in for the realtime hub. Events arrive as a Poisson process (~1 every 5 s) and
// are built from a pool of real, already-redacted API data (recent orders, low-stock rows), so they
// never carry fields the role may not see. Seeded PRNG, no faker. Pure: no Nuxt or DOM imports, so
// unit tests drive it with a fake clock.
import type { OrderListItemDto } from '#shared/types/dto/orders'
import type { InventoryRowDto } from '#shared/types/dto/products'
import type { Channel, PaymentMethod } from '#shared/types/enums'
import type { RealtimeEvent } from '#shared/types/realtime'
import { mulberry32 } from '#shared/utils/prng'
import { toIsoDateTime } from '#shared/utils/riyadh-time'
import { createEmitter, type RealtimeTransport } from './transport'

export interface SimulatorPool {
  /** Template orders (customer, city and basket are reused; channel, payment and time are new). */
  orders: OrderListItemDto[]
  /** Low or out-of-stock rows; empty without inventory.read. */
  stock: InventoryRowDto[]
  /** Carriers by channel, as seen in recent shipments. */
  carriers: Partial<Record<Channel, string[]>>
}

export interface SimulatorClock {
  now: () => number
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (handle: unknown) => void
}

export interface SimulatorOptions {
  loadPool: () => Promise<SimulatorPool>
  seed?: number
  /** Mean time between events. */
  meanIntervalMs?: number
  /** Multiplier for the interval (e.g. 6 while the tab is hidden). */
  slowdown?: () => number
  clock?: SimulatorClock
}

const CHANNEL_MIX: [Channel, number][] = [['website', 30], ['salla', 20], ['noon', 20], ['amazon', 15], ['social', 15]]
const PAYMENT_MIX: [PaymentMethod, number][] = [['mada', 40], ['applePay', 25], ['tabby', 12], ['tamara', 10], ['cod', 13]]
const FALLBACK_CARRIERS: Record<Channel, string[]> = {
  website: ['SMSA Express', 'Aramex', 'SPL'],
  salla: ['SMSA Express', 'Aramex', 'J&T Express'],
  noon: ['Noon Express'],
  amazon: ['Amazon Shipping'],
  social: ['SMSA Express', 'SPL'],
}

const systemClock: SimulatorClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: handle => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/** Event generator over a pool. Separate from the timer so tests can step it directly. */
export function createEventSource(pool: SimulatorPool, seed: number) {
  const rng = mulberry32(seed)
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!
  const weighted = <T>(mix: [T, number][]): T => {
    let r = rng() * mix.reduce((s, [, w]) => s + w, 0)
    for (const [value, w] of mix) if ((r -= w) < 0) return value
    return mix[mix.length - 1]![0]
  }

  const templates = pool.orders.filter(o => o.status !== 'returned')
  let nextNumber = Math.max(100_000, ...pool.orders.map(o => Number(o.number.replace(/\D/g, '')) || 0)) + 1
  /** Placed but not shipped yet: simulated orders first, then paid pool orders. */
  const toShip: OrderListItemDto[] = pool.orders.filter(o => o.status === 'paid')
  const stock = pool.stock.map(row => ({ ...row }))

  function orderCreated(at: number): RealtimeEvent {
    const template = pick(templates)
    const paymentMethod = weighted(PAYMENT_MIX)
    const number = nextNumber++
    const data: OrderListItemDto = {
      ...template,
      id: String(number),
      number: `SH-${number}`,
      createdAt: toIsoDateTime(at),
      status: paymentMethod === 'cod' ? 'pending' : 'paid',
      channel: weighted(CHANNEL_MIX),
      paymentMethod,
    }
    if (data.status === 'paid') toShip.push(data)
    return { type: 'order.created', id: `order.created:${data.id}`, at: data.createdAt, data }
  }

  function orderShipped(at: number): RealtimeEvent {
    const order = toShip.splice(Math.floor(rng() * Math.min(toShip.length, 4)), 1)[0]!
    const carriers = pool.carriers[order.channel]?.length ? pool.carriers[order.channel]! : FALLBACK_CARRIERS[order.channel]
    return {
      type: 'order.shipped',
      id: `order.shipped:${order.id}`,
      at: toIsoDateTime(at),
      data: { orderId: order.id, number: order.number, city: order.city, carrier: pick(carriers) },
    }
  }

  function stockLow(at: number): RealtimeEvent {
    const candidates = stock.filter(r => r.available > 0)
    const row = pick(candidates)
    const sold = Math.min(row.available, 1 + Math.floor(rng() * 3))
    row.onHand -= sold
    row.available -= sold
    row.status = row.available <= 0 ? 'out' : 'low'
    return { type: 'stock.low', id: `stock.low:${row.skuCode}:${row.warehouseId}:${at}`, at: toIsoDateTime(at), data: { ...row } }
  }

  return {
    next(at: number): RealtimeEvent | null {
      if (!templates.length) return null
      const r = rng()
      const canShip = toShip.length > 0
      const canStock = stock.some(row => row.available > 0)
      if (r < 0.12 && canStock) return stockLow(at)
      if (r < 0.32 && canShip) return orderShipped(at)
      return orderCreated(at)
    },
    /** Exponential gap for a Poisson process with the given mean. */
    gap(meanMs: number): number {
      return Math.round(-Math.log(1 - rng()) * meanMs)
    },
  }
}

export function createSimulator(options: SimulatorOptions): RealtimeTransport {
  const clock = options.clock ?? systemClock
  const mean = options.meanIntervalMs ?? 5_000
  const emitter = createEmitter()
  let source: ReturnType<typeof createEventSource> | null = null
  let timer: unknown = null
  let running = false

  function schedule() {
    if (!running || !source) return
    const delay = Math.max(400, source.gap(mean * (options.slowdown?.() ?? 1)))
    timer = clock.setTimeout(() => {
      timer = null
      if (!running || !source) return
      const event = source.next(clock.now())
      if (event) emitter.emit(event)
      schedule()
    }, delay)
  }

  return {
    async start() {
      if (running) return
      running = true
      // The pool is loaded once per transport: a role switch creates a new transport.
      source ??= createEventSource(await options.loadPool(), options.seed ?? 2025)
      if (running && timer === null) schedule()
    },
    async stop() {
      running = false
      if (timer !== null) clock.clearTimeout(timer)
      timer = null
    },
    on: emitter.on,
    off: emitter.off,
  }
}
