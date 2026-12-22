// Decodes the generated dataset into typed-array columns and derived stats (see server/data/format.ts).
// Pure module (no h3/Nitro, no dataset import) so tests can hydrate a pinned dataset. The live
// instance is `db` in ./db.ts.
import type { LookupsDto } from '#shared/types/dto/lookups'
import type { Channel, CollectionCode, CustomerSegment, OrderStatus, PackType, PaymentMethod, SizeCode } from '#shared/types/enums'
import { CHANNELS, COLLECTIONS, CUSTOMER_SEGMENTS, ORDER_STATUSES, PACK_TYPES, PAYMENT_METHODS, VIP_MIN_LTV_SAR, VIP_MIN_ORDERS } from '#shared/utils/enum-values'
import { riyadhDay, toIsoDateTime } from '#shared/utils/riyadh-time'
import type { EncodedCoupon, EncodedDataset, EncodedProduct } from '../data/format'
import { ORDER_NUMBER_BASE } from '../data/format'
import { orderAmounts } from '../data/pricing'
import { vatIncluded } from '#shared/utils/money'

export interface Sku {
  index: number
  code: string
  product: number
  size: SizeCode
  pack: PackType
  /** Halalas, VAT-inclusive. */
  price: number
  /** Halalas, ex VAT. */
  cost: number
  barcode: string
  collectionBit: number
  packBit: number
}

export interface Customer {
  index: number
  id: string
  name: string
  /** Lower-cased name for search. */
  search: string
  /** Position in a locale-aware sort by name (integer sort keys keep sorting cheap). */
  nameRank: number
  phone: string
  city: number
  region: number
  district: string
  addressLine: string
  email: string
  preferredChannel: Channel
  orderCount: number
  firstMs: number
  lastMs: number
  /** Halalas, excluding returned orders. */
  ltv: number
  segment: CustomerSegment
  favouriteCollection: CollectionCode
}

/** Column store of orders, sorted by createdMs. Money in halalas. */
export interface OrdersTable {
  count: number
  createdMs: Float64Array
  /** createdAt as an ISO string, precomputed so list/export requests don't format dates. */
  createdIso: string[]
  day: Int32Array
  customer: Int32Array
  channel: Uint8Array
  payment: Uint8Array
  status: Uint8Array
  coupon: Int16Array
  city: Uint8Array
  region: Uint8Array
  /** Lines of order i are itemStart[i] … itemStart[i + 1] - 1. */
  itemStart: Int32Array
  itemSku: Uint16Array
  itemQty: Uint8Array
  /**
   * Per line, precomputed so aggregations are pure typed-array loops (halalas): revenue after a
   * pro-rata share of the order discount (no shipping), the same ex VAT, and gross profit.
   */
  lineRevenue: Int32Array
  lineNet: Int32Array
  lineProfit: Int32Array
  lineProduct: Uint16Array
  lineCollectionBit: Uint8Array
  linePackBit: Uint8Array
  units: Uint16Array
  /** Customer name rank of each order, for sorting by customer. */
  nameRank: Int32Array
  subtotal: Int32Array
  discount: Int32Array
  shipping: Int32Array
  total: Int32Array
  vat: Int32Array
  cost: Int32Array
  grossProfit: Int32Array
  collectionMask: Uint8Array
  packMask: Uint8Array
  /** 1 if this is the customer's first order (new-customer counts). */
  firstOrder: Uint8Array
}

export interface Db {
  meta: EncodedDataset['meta']
  reference: EncodedDataset['reference']
  lookups: LookupsDto
  products: EncodedProduct[]
  skus: Sku[]
  customers: Customer[]
  orders: OrdersTable
  inventory: EncodedDataset['inventory']
  users: EncodedDataset['users']
  cityIndex: Map<string, number>
  regionIndex: Map<string, number>
  couponIndex: Map<string, number>
}

export const SEGMENT_VIP_LTV = VIP_MIN_LTV_SAR * 100 // halalas

export function orderNumber(index: number): number {
  return ORDER_NUMBER_BASE + index
}

/** Order id → index, or -1. Ids are the order number as a string ("104233"). */
export function orderIndexFromId(db: Db, id: string): number {
  if (!/^\d{6,9}$/.test(id)) return -1
  const index = Number(id) - ORDER_NUMBER_BASE
  return index >= 0 && index < db.orders.count ? index : -1
}

export function hydrate(data: EncodedDataset): Db {
  const ref = data.reference
  const regionIndex = new Map(ref.regions.map((r, i) => [r.code, i]))
  const cityIndex = new Map(ref.cities.map((c, i) => [c.code, i]))
  const couponIndex = new Map(ref.coupons.map((c, i) => [c.code, i]))
  const cityRegion = ref.cities.map(c => regionIndex.get(c.regionCode) ?? 0)

  const skus: Sku[] = data.skus.map(([product, size, pack, price, cost, code, barcode], index) => ({
    index, code, product, size, pack, price, cost, barcode,
    collectionBit: 1 << COLLECTIONS.indexOf(data.products[product]!.collection),
    packBit: 1 << PACK_TYPES.indexOf(pack),
  }))

  // ---- orders
  const enc = data.orders
  const n = enc.dt.length
  const o: OrdersTable = {
    count: n,
    createdMs: new Float64Array(n),
    createdIso: new Array<string>(n),
    day: new Int32Array(n),
    customer: Int32Array.from(enc.customer),
    channel: Uint8Array.from(enc.channel),
    payment: Uint8Array.from(enc.payment),
    status: Uint8Array.from(enc.status),
    coupon: Int16Array.from(enc.coupon),
    city: new Uint8Array(n),
    region: new Uint8Array(n),
    itemStart: new Int32Array(n + 1),
    itemSku: Uint16Array.from(enc.itemSku),
    itemQty: Uint8Array.from(enc.itemQty),
    lineRevenue: new Int32Array(enc.itemSku.length),
    lineNet: new Int32Array(enc.itemSku.length),
    lineProfit: new Int32Array(enc.itemSku.length),
    lineProduct: new Uint16Array(enc.itemSku.length),
    lineCollectionBit: new Uint8Array(enc.itemSku.length),
    linePackBit: new Uint8Array(enc.itemSku.length),
    units: new Uint16Array(n),
    nameRank: new Int32Array(n),
    subtotal: new Int32Array(n),
    discount: new Int32Array(n),
    shipping: new Int32Array(n),
    total: new Int32Array(n),
    vat: new Int32Array(n),
    cost: new Int32Array(n),
    grossProfit: new Int32Array(n),
    collectionMask: new Uint8Array(n),
    packMask: new Uint8Array(n),
    firstOrder: new Uint8Array(n),
  }
  const cityOf = data.customers.map(c => c[2])
  let seconds = 0
  let line = 0
  for (let i = 0; i < n; i++) {
    seconds += enc.dt[i]!
    const ms = data.meta.startMs + seconds * 1000
    o.createdMs[i] = ms
    o.createdIso[i] = toIsoDateTime(ms)
    o.day[i] = riyadhDay(ms)
    const city = cityOf[o.customer[i]!]!
    o.city[i] = city
    o.region[i] = cityRegion[city]!
    o.itemStart[i] = line
    let subtotal = 0
    let cost = 0
    let units = 0
    let cmask = 0
    let pmask = 0
    for (let k = 0; k < enc.lines[i]!; k++, line++) {
      const sku = skus[o.itemSku[line]!]!
      const qty = o.itemQty[line]!
      subtotal += sku.price * qty
      cost += sku.cost * qty
      units += qty
      cmask |= sku.collectionBit
      pmask |= sku.packBit
    }
    const coupon: EncodedCoupon | undefined = o.coupon[i]! >= 0 ? ref.coupons[o.coupon[i]!] : undefined
    const a = orderAmounts(subtotal, coupon, ref)
    const goods = a.subtotal - a.discount
    o.subtotal[i] = a.subtotal
    o.discount[i] = a.discount
    o.shipping[i] = a.shipping
    o.total[i] = a.total
    o.vat[i] = a.vat
    o.cost[i] = cost
    o.grossProfit[i] = goods - vatIncluded(goods) - cost
    o.units[i] = units
    o.collectionMask[i] = cmask
    o.packMask[i] = pmask
    for (let l = o.itemStart[i]!; l < line; l++) {
      const sku = skus[o.itemSku[l]!]!
      const qty = o.itemQty[l]!
      const revenue = a.subtotal > 0 ? Math.round((sku.price * qty * goods) / a.subtotal) : 0
      const net = revenue - vatIncluded(revenue)
      o.lineRevenue[l] = revenue
      o.lineNet[l] = net
      o.lineProfit[l] = net - sku.cost * qty
      o.lineProduct[l] = sku.product
      o.lineCollectionBit[l] = sku.collectionBit
      o.linePackBit[l] = sku.packBit
    }
  }
  o.itemStart[n] = line

  // ---- customers: stats derived from their orders
  const returned = ORDER_STATUSES.indexOf('returned')
  const stats = data.customers.map(() => ({ count: 0, first: 0, last: 0, ltv: 0, coll: new Array<number>(COLLECTIONS.length).fill(0) }))
  for (let i = 0; i < n; i++) {
    const s = stats[o.customer[i]!]!
    if (s.count === 0) {
      s.first = o.createdMs[i]!
      o.firstOrder[i] = 1
    }
    s.count++
    s.last = o.createdMs[i]!
    if (o.status[i] !== returned) s.ltv += o.total[i]!
    for (let l = o.itemStart[i]!; l < o.itemStart[i + 1]!; l++) {
      const sku = skus[o.itemSku[l]!]!
      s.coll[COLLECTIONS.indexOf(data.products[sku.product]!.collection)]! += o.itemQty[l]!
    }
  }
  const customers: Customer[] = data.customers.map(([name, phone, city, district, addressLine, email, channel], index) => {
    const s = stats[index]!
    const segment: CustomerSegment = s.count >= VIP_MIN_ORDERS || s.ltv > SEGMENT_VIP_LTV ? 'vip' : s.count >= 2 ? 'returning' : 'new'
    const fav = s.coll.indexOf(Math.max(...s.coll))
    return {
      index,
      id: `C${String(index + 1).padStart(5, '0')}`,
      name,
      search: name.toLowerCase(),
      nameRank: 0,
      phone,
      city,
      region: cityRegion[city]!,
      district,
      addressLine,
      email,
      preferredChannel: CHANNELS[channel]!,
      orderCount: s.count,
      firstMs: s.first,
      lastMs: s.last,
      ltv: s.ltv,
      segment,
      favouriteCollection: COLLECTIONS[Math.max(0, fav)]!,
    }
  })
  const collator = new Intl.Collator('ar', { sensitivity: 'base' })
  ;[...customers].sort((a, b) => collator.compare(a.name, b.name)).forEach((c, rank) => (c.nameRank = rank))
  for (let i = 0; i < n; i++) o.nameRank[i] = customers[o.customer[i]!]!.nameRank

  const lookups: LookupsDto = {
    channels: ref.channels,
    paymentMethods: ref.paymentMethods,
    statuses: ref.statuses,
    collections: ref.collections,
    packTypes: ref.packTypes,
    sizes: ref.sizes,
    regions: ref.regions,
    cities: ref.cities,
    warehouses: ref.warehouses,
    coupons: ref.coupons.map(c => ({ code: c.code, name: c.campaign })),
    dataset: { firstDate: data.meta.firstDate, anchorDate: data.meta.anchorDate, generatedAt: data.meta.generatedAt, seed: data.meta.seed },
  }

  return {
    meta: data.meta,
    reference: ref,
    lookups,
    products: data.products,
    skus,
    customers,
    orders: o,
    inventory: data.inventory,
    users: data.users,
    cityIndex,
    regionIndex,
    couponIndex,
  }
}

/** Index helpers for enum columns. */
export const enumIndex = {
  channel: (v: Channel) => CHANNELS.indexOf(v),
  payment: (v: PaymentMethod) => PAYMENT_METHODS.indexOf(v),
  status: (v: OrderStatus) => ORDER_STATUSES.indexOf(v),
  segment: (v: CustomerSegment) => CUSTOMER_SEGMENTS.indexOf(v),
}

