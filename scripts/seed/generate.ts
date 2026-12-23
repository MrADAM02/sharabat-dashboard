// Pure dataset generator: the same seed and anchor date always give the same dataset.
// All randomness comes from faker's seeded generator, consumed in a fixed order.
import { faker } from '@faker-js/faker'
import type { IsoDate } from '../../shared/types/common'
import type { Channel, PaymentMethod } from '../../shared/types/enums'
import { CHANNELS, ORDER_STATUSES, PAYMENT_METHODS, SIZES } from '../../shared/utils/enum-values'
import { orderStatusAt, orderTimeline } from '../../shared/utils/order-timeline'
import { DAY_MS, dayToIsoDate, isoDateToDay, riyadhDayStartMs, toIsoDateTime } from '../../shared/utils/riyadh-time'
import type {
  EncodedCustomer, EncodedDataset, EncodedInventoryRow, EncodedOrders, EncodedSku,
} from '../../server/data/format'
import { ORDER_NUMBER_BASE } from '../../server/data/format'
import { couponApplies } from '../../server/data/pricing'
import { buildCalendar } from './calendar'
import { catalog, PRICE_BANDS } from './catalog'
import { districts, expatFirst, expatLast, families, femaleFirst, maleFirst, streets, type Pair } from './names'
import * as ref from './reference'

export const DEFAULT_SEED = 2025
const TARGET_ORDERS = 18_000
const WINDOW_MONTHS = 18
const MONTHLY_GROWTH = 1.04
const FREE_SHIPPING_FROM = 19_900
const SHIPPING_FEE = 2_500

export interface GenerateOptions {
  anchorDate: IsoDate
  seed?: number
  /**
   * Last moment with orders (epoch ms). A build on the anchor day passes "now", so the data never
   * holds orders later than the build; order statuses age against it too. Omitted: the whole
   * anchor day (deterministic for a pinned anchor).
   */
  cutoffMs?: number
}

// ---------------------------------------------------------------- random helpers
const rand = () => faker.number.float()
const randInt = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))
const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!

/** Cumulative weights → index, by binary search. */
function cumulative(weights: readonly number[]): Float64Array<ArrayBuffer> {
  const out = new Float64Array(weights.length)
  let sum = 0
  weights.forEach((w, i) => (out[i] = sum += w))
  return out
}
function pickCumulative(cum: Float64Array): number {
  const target = rand() * cum[cum.length - 1]!
  let lo = 0
  let hi = cum.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (cum[mid]! > target) hi = mid
    else lo = mid + 1
  }
  return lo
}
function weighted<T extends string>(weights: Record<T, number>): () => T {
  const keys = Object.keys(weights) as T[]
  const cum = cumulative(keys.map(k => weights[k]))
  return () => keys[pickCumulative(cum)]!
}
function gaussian(): number {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())
}
function poisson(lambda: number): number {
  if (lambda > 30) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * gaussian()))
  const limit = Math.exp(-lambda)
  let k = 0
  let p = rand()
  while (p > limit) {
    k++
    p *= rand()
  }
  return k
}

// ---------------------------------------------------------------- model constants
/** Riyadh hour-of-day weights: quiet mornings, peak 21:00–01:00. */
const HOURLY = [6, 4, 2.5, 1.5, 0.8, 0.5, 0.6, 1, 1.8, 2.6, 3.2, 3.6, 3.8, 3.6, 3.5, 3.6, 4, 4.5, 5, 5.8, 6.8, 8, 8.5, 7.5]
const CHANNEL_MIX: Record<Channel, number> = { website: 30, salla: 20, noon: 20, amazon: 15, social: 15 }
const PAYMENT_MIX: Record<PaymentMethod, number> = { mada: 40, applePay: 25, tabby: 12, tamara: 10, cod: 13 }
/** Marketplaces settle their own instalment options, so Tabby/Tamara show up less there. */
const PAYMENT_BY_CHANNEL: Record<Channel, Record<PaymentMethod, number>> = {
  website: PAYMENT_MIX,
  salla: PAYMENT_MIX,
  social: { ...PAYMENT_MIX, cod: 22 },
  noon: { ...PAYMENT_MIX, tabby: 5, tamara: 3 },
  amazon: { ...PAYMENT_MIX, tabby: 3, tamara: 2 },
}
const RETURN_RATE: Record<Channel, number> = { website: 0.04, salla: 0.045, noon: 0.07, amazon: 0.065, social: 0.035 }
const SIZE_WEIGHT: Record<string, number> = { s: 0.2, m: 0.35, l: 0.3, xl: 0.15, kidsS: 0.33, kidsM: 0.34, kidsL: 0.33 }
const PACK_WEIGHT: Record<string, number> = { single: 0.45, pack3: 0.35, pack5: 0.2, giftBox: 1 }
const SIZE_CODE: Record<string, string> = { kidsS: 'KS', kidsM: 'KM', kidsL: 'KL', s: 'S', m: 'M', l: 'L', xl: 'XL' }
const PACK_CODE: Record<string, string> = { single: '1', pack3: '3', pack5: '5', giftBox: 'GB' }
const EMAIL_DOMAINS = ['example.com', 'example.net', 'example.org']

function snapPrice(sar: number): number {
  return Math.max(9, Math.round((sar + 1) / 10) * 10 - 1)
}

function ean13(body12: string): string {
  const sum = [...body12].reduce((s, ch, i) => s + Number(ch) * (i % 2 ? 3 : 1), 0)
  return body12 + ((10 - (sum % 10)) % 10)
}

function windowStart(anchorDay: number): number {
  const a = new Date(anchorDay * DAY_MS)
  const y = a.getUTCFullYear()
  const m = a.getUTCMonth() - WINDOW_MONTHS
  const lastOfMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return Date.UTC(y, m, Math.min(a.getUTCDate(), lastOfMonth)) / DAY_MS + 1
}

// ---------------------------------------------------------------- generator
export function generate({ anchorDate, seed = DEFAULT_SEED, cutoffMs }: GenerateOptions): EncodedDataset {
  faker.seed(seed)
  const anchorDay = isoDateToDay(anchorDate)
  const firstDay = windowStart(anchorDay)
  const startMs = riyadhDayStartMs(firstDay)
  const endMs = Math.min(riyadhDayStartMs(anchorDay + 1) - 1000, cutoffMs ?? Infinity)
  const dayCount = anchorDay - firstDay + 1
  const calendar = buildCalendar(firstDay, anchorDay)

  // ---- catalog → SKUs
  const skus: EncodedSku[] = []
  const skuWeight: number[] = []
  const skuProduct: number[] = []
  let barcodeSeq = 1
  catalog.forEach((p, pi) => {
    const variants = p.packs.flatMap(pack => p.sizes.map(size => ({ pack, size })))
    const norm = variants.reduce((s, v) => s + SIZE_WEIGHT[v.size]! * PACK_WEIGHT[v.pack]!, 0)
    for (const { pack, size } of variants) {
      const [lo, hi] = PRICE_BANDS[pack]
      const price = snapPrice(lo + p.tier * (hi - lo)) * 100
      const cost = Math.round((price * (0.3 + rand() * 0.1)) / 50) * 50
      const code = `SH-${p.short}-${SIZE_CODE[size]}-${PACK_CODE[pack]}`
      const barcode = ean13(`6287451${String(barcodeSeq++).padStart(5, '0')}`)
      skus.push([pi, size, pack, price, cost, code, barcode])
      skuWeight.push((p.popularity * SIZE_WEIGHT[size]! * PACK_WEIGHT[pack]!) / norm)
      skuProduct.push(pi)
    }
  })

  // ---- order times: expected volume per day, Poisson draw, hour-of-day curve
  const hourCum = cumulative(HOURLY)
  const rawDemand = calendar.days.map((d, i) => d.demand * MONTHLY_GROWTH ** (i / 30.44))
  const base = TARGET_ORDERS / rawDemand.reduce((s, v) => s + v, 0)
  const secondsOfDay: number[] = []
  const dayOfOrder: number[] = []
  for (let i = 0; i < dayCount; i++) {
    const count = poisson(rawDemand[i]! * base)
    const times: number[] = []
    for (let k = 0; k < count; k++) times.push(pickCumulative(hourCum) * 3600 + randInt(0, 3599))
    times.sort((a, b) => a - b)
    for (const t of times) {
      secondsOfDay.push(t)
      dayOfOrder.push(i)
    }
  }
  const orderCount = secondsOfDay.length

  // ---- customers and orders, in time order
  const cityCum = cumulative(ref.cities.map(c => c.weight))
  const channelPick = weighted(CHANNEL_MIX)
  const paymentPick = Object.fromEntries(CHANNELS.map(c => [c, weighted(PAYMENT_BY_CHANNEL[c])])) as Record<Channel, () => PaymentMethod>
  const customers: EncodedCustomer[] = []
  const customerOrders: number[] = []
  const tickets: number[] = []
  const usedEmails = new Set<string>()

  const newCustomer = (): number => {
    const arabic = rand() < 0.7
    const expat = !arabic && rand() < 0.3
    let name: string
    let emailLocal: string
    let script: 0 | 1
    if (expat) {
      const first = pick(expatFirst)
      const last = pick(expatLast)
      name = `${first} ${last}`
      emailLocal = `${first}.${last}`
      script = 1
    }
    else {
      const first: Pair = rand() < 0.52 ? pick(maleFirst) : pick(femaleFirst)
      const family = pick(families)
      script = arabic ? 0 : 1
      name = `${first[script]} ${family[script]}`
      emailLocal = `${first[1]}.${family[1].replace(/^Al-/, '')}`
    }
    let email = `${emailLocal.toLowerCase()}@${pick(EMAIL_DOMAINS)}`
    while (usedEmails.has(email)) email = `${emailLocal.toLowerCase()}${randInt(1, 999)}@${pick(EMAIL_DOMAINS)}`
    usedEmails.add(email)
    const phone = `05${pick([0, 3, 4, 5, 6, 8, 9])}${faker.string.numeric(7)}`
    const city = pickCumulative(cityCum)
    const district = pick(districts)[script]
    const street = pick(streets)[script]
    const building = randInt(1000, 9999)
    const unit = randInt(1, 30)
    const line = script === 0 ? `${street}، مبنى ${building}، وحدة ${unit}` : `Bldg ${building}, ${street}, Unit ${unit}`
    customers.push([name, phone, city, district, line, email, CHANNELS.indexOf(channelPick())])
    customerOrders.push(0)
    return customers.length - 1
  }
  const loyalty = () => {
    const r = rand()
    return r < 0.7 ? 1 : r < 0.9 ? 2 : r < 0.975 ? 4 : 7
  }

  const orders: EncodedOrders = { dt: [], customer: [], channel: [], payment: [], status: [], coupon: [], lines: [], itemSku: [], itemQty: [] }
  const units30 = new Float64Array(skus.length)
  const last30From = dayCount - 30
  let skuCum: Float64Array<ArrayBuffer> = new Float64Array(0)
  let cumDay = -1
  let prevSeconds = 0

  for (let i = 0; i < orderCount; i++) {
    const di = dayOfOrder[i]!
    const day = firstDay + di
    const f = calendar.days[di]!
    if (di !== cumDay) {
      skuCum = cumulative(skus.map(([pi, , pack], s) => {
        const p = catalog[pi]!
        if (p.limited === 'nationalDay' && !f.nationalDay) return 0
        if (p.archivedDaysAgo !== undefined && day > anchorDay - p.archivedDaysAgo) return 0
        return skuWeight[s]! * f.collection[p.collection] * f.pack[pack]
      }))
      cumDay = di
    }

    const seconds = di * 86_400 + secondsOfDay[i]!
    // Orders are generated in time order, so everything after the cutoff is the tail.
    if (startMs + seconds * 1000 > endMs) break
    orders.dt.push(seconds - prevSeconds)
    prevSeconds = seconds

    // Customer: repeat buyers become more common as the base grows.
    const repeatChance = Math.min(0.64, 0.25 + customers.length / 7000)
    let c: number
    if (tickets.length && rand() < repeatChance) c = tickets[Math.floor(tickets.length * Math.sqrt(rand()))]!
    else {
      c = newCustomer()
      for (let k = loyalty(); k > 0; k--) tickets.push(c)
    }
    const priorOrders = customerOrders[c]!
    customerOrders[c] = priorOrders + 1
    tickets.push(c)

    const channel: Channel = rand() < 0.7 ? CHANNELS[customers[c]![6]]! : channelPick()
    const payment = paymentPick[channel]()

    // Lines
    const lineCount = rand() < 0.62 ? 1 : rand() < 0.71 ? 2 : 3
    const chosen: number[] = []
    let subtotal = 0
    for (let l = 0; l < lineCount; l++) {
      let s = pickCumulative(skuCum)
      for (let tries = 0; chosen.includes(s) && tries < 5; tries++) s = pickCumulative(skuCum)
      if (chosen.includes(s)) continue
      chosen.push(s)
      const r = rand()
      const qty = r < 0.8 ? 1 : r < 0.96 ? 2 : 3
      orders.itemSku.push(s)
      orders.itemQty.push(qty)
      subtotal += skus[s]![3] * qty
      if (di >= last30From) units30[s] = units30[s]! + qty
    }
    orders.lines.push(chosen.length)

    // Coupon: one per order, only when it applies.
    let coupon = -1
    const coupons = calendar.coupons
    const tryCoupon = (index: number, chance: number) => {
      if (coupon === -1 && index >= 0 && rand() < chance && couponApplies(coupons[index]!, subtotal)) coupon = index
    }
    tryCoupon(f.eventCoupon, 0.3)
    if (priorOrders === 0) tryCoupon(0, 0.18)
    if (channel === 'social') tryCoupon(1, 0.2)
    if (priorOrders >= 4) tryCoupon(2, 0.25)

    const createdMs = startMs + seconds * 1000
    const number = ORDER_NUMBER_BASE + i
    const willReturn = rand() < RETURN_RATE[channel]
    const status = orderStatusAt(createdMs, orderTimeline(number, payment === 'cod'), willReturn, endMs)

    orders.customer.push(c)
    orders.channel.push(CHANNELS.indexOf(channel))
    orders.payment.push(PAYMENT_METHODS.indexOf(payment))
    orders.status.push(ORDER_STATUSES.indexOf(status))
    orders.coupon.push(coupon)
  }

  // ---- inventory per SKU × warehouse, sized from the last 30 days of sales
  const inventory: EncodedInventoryRow[] = []
  skus.forEach((sku, s) => {
    const p = catalog[sku[0]]!
    ref.warehouses.forEach((wh, w) => {
      const velocity = (units30[s]! * wh.share) / 30
      const reorderLevel = Math.max(4, Math.ceil(velocity * 10))
      const reorderQty = Math.max(12, Math.ceil((velocity * 30) / 6) * 6)
      const reserved = Math.floor(velocity * rand() * 1.5)
      const r = rand()
      let onHand: number
      if (p.archivedDaysAgo !== undefined) onHand = reserved
      else if (r < 0.03) onHand = reserved // out: nothing available
      else if (r < 0.11) onHand = reserved + randInt(1, reorderLevel) // low
      else onHand = reserved + reorderLevel + 1 + Math.round(reorderLevel * (0.4 + rand() * 3.6)) + randInt(0, 10)
      inventory.push([s, w, onHand, reserved, reorderLevel, reorderQty])
    })
  })

  const users = ref.users.map(u => ({ ...u, lastActiveAt: toIsoDateTime(endMs - Math.floor(rand() * 72) * 3_600_000 - randInt(0, 3599) * 1000) }))

  return {
    version: 1,
    meta: {
      seed,
      firstDate: dayToIsoDate(firstDay),
      anchorDate,
      generatedAt: toIsoDateTime(endMs),
      startMs,
      endMs,
    },
    reference: {
      channels: ref.channels,
      paymentMethods: ref.paymentMethods,
      statuses: ref.statuses,
      collections: ref.collections,
      packTypes: ref.packTypes,
      sizes: ref.sizes.filter(s => SIZES.includes(s.code)),
      regions: ref.regions,
      cities: ref.cities.map(({ weight: _w, ...c }) => c),
      warehouses: ref.warehouses.map(({ share: _s, ...w }) => w),
      warehouseShares: ref.warehouses.map(w => w.share),
      carriers: ref.carriers,
      coupons: calendar.coupons,
      freeShippingFrom: FREE_SHIPPING_FROM,
      shippingFee: SHIPPING_FEE,
    },
    products: catalog.map(p => ({
      id: p.id,
      name: p.name,
      collection: p.collection,
      colorway: p.colorway,
      colorHex: p.colorHex,
      status: p.archivedDaysAgo !== undefined ? 'archived' : 'active',
      description: p.description,
    })),
    skus,
    customers,
    orders,
    inventory,
    users,
  }
}

/** Years without Hijri dates in calendar.ts (Ramadan/Eid missing): the seed warns about these. */
export function missingHijriYears(anchorDate: IsoDate): number[] {
  const anchorDay = isoDateToDay(anchorDate)
  return buildCalendar(windowStart(anchorDay), anchorDay).missingHijriYears
}
