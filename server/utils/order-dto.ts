// Order rows → contract DTOs (shared/types/dto/orders.ts). Always pass the result through redact().
// Optional fields are omitted, never null (ASP.NET Core WhenWritingNull).
import type { OrderDetailDto, OrderEventDto, OrderItemDto, OrderListItemDto } from '#shared/types/dto/orders'
import type { Channel } from '#shared/types/enums'
import { CHANNELS, ORDER_STATUSES, PAYMENT_METHODS } from '#shared/utils/enum-values'
import { halalasToSar } from '#shared/utils/money'
import { orderTimeline } from '#shared/utils/order-timeline'
import { mulberry32 } from '#shared/utils/prng'
import { toIsoDateTime } from '#shared/utils/riyadh-time'
import { type Db, orderNumber } from './hydrate'

/** "0501234567" → "050 123 4567". */
export function formatPhone(raw: string): string {
  return `${raw.slice(0, 3)} ${raw.slice(3, 6)} ${raw.slice(6)}`
}

export function toOrderListItem(db: Db, i: number): OrderListItemDto {
  const o = db.orders
  const customer = db.customers[o.customer[i]!]!
  const coupon = o.coupon[i]! >= 0 ? db.reference.coupons[o.coupon[i]!] : undefined
  const n = orderNumber(i)
  const dto: OrderListItemDto = {
    id: String(n),
    number: `SH-${n}`,
    createdAt: o.createdIso[i]!,
    status: ORDER_STATUSES[o.status[i]!]!,
    channel: CHANNELS[o.channel[i]!]!,
    paymentMethod: PAYMENT_METHODS[o.payment[i]!]!,
    customerId: customer.id,
    customerName: customer.name,
    city: db.reference.cities[o.city[i]!]!.code,
    regionCode: db.reference.regions[o.region[i]!]!.code,
    itemCount: o.units[i]!,
    ...(coupon ? { couponCode: coupon.code } : {}),
    subtotal: halalasToSar(o.subtotal[i]!),
    discount: halalasToSar(o.discount[i]!),
    shipping: halalasToSar(o.shipping[i]!),
    vat: halalasToSar(o.vat[i]!),
    total: halalasToSar(o.total[i]!),
    costTotal: halalasToSar(o.cost[i]!),
    grossProfit: halalasToSar(o.grossProfit[i]!),
  }
  return dto
}

const TRACKING: Record<string, (r: () => number) => string> = {
  'SMSA Express': r => `29${digits(r, 10)}`,
  'Aramex': r => digits(r, 11),
  'SPL': r => `RR${digits(r, 9)}SA`,
  'J&T Express': r => `JTS${digits(r, 12)}`,
  'Noon Express': r => `NEX${digits(r, 10)}`,
  'Amazon Shipping': r => `TBA${digits(r, 12)}`,
}

function digits(r: () => number, count: number): string {
  let s = ''
  for (let k = 0; k < count; k++) s += Math.floor(r() * 10)
  return s
}

/** Carrier and tracking number, derived from the order number so they are stable. */
export function shipment(carriers: Record<Channel, string[]>, channel: Channel, number: number): { carrier: string, trackingNumber: string } {
  const r = mulberry32(number * 7919)
  const options = carriers[channel]
  const carrier = options[Math.floor(r() * options.length)]!
  return { carrier, trackingNumber: (TRACKING[carrier] ?? (rr => digits(rr, 12)))(r) }
}

export function toOrderDetail(db: Db, i: number): OrderDetailDto {
  const o = db.orders
  const base = toOrderListItem(db, i)
  const customer = db.customers[o.customer[i]!]!
  const items: OrderItemDto[] = []
  for (let l = o.itemStart[i]!; l < o.itemStart[i + 1]!; l++) {
    const sku = db.skus[o.itemSku[l]!]!
    const product = db.products[sku.product]!
    const qty = o.itemQty[l]!
    items.push({
      skuId: sku.code,
      skuCode: sku.code,
      productId: product.id,
      productName: product.name,
      collection: product.collection,
      size: sku.size,
      packType: sku.pack,
      colorHex: product.colorHex,
      quantity: qty,
      unitPrice: halalasToSar(sku.price),
      lineTotal: halalasToSar(sku.price * qty),
      unitCost: halalasToSar(sku.cost),
    })
  }

  const number = orderNumber(i)
  const cod = base.paymentMethod === 'cod'
  const t = orderTimeline(number, cod)
  const created = o.createdMs[i]!
  const reached = ORDER_STATUSES.indexOf(base.status)
  const step = (s: (typeof ORDER_STATUSES)[number]) => reached >= ORDER_STATUSES.indexOf(s)
  const ship = step('shipped') ? shipment(db.reference.carriers, base.channel, number) : undefined
  const timeline: OrderEventDto[] = [{ at: toIsoDateTime(created), status: 'pending', ...(cod ? { note: { ar: 'الدفع عند الاستلام', en: 'Cash on delivery' } } : {}) }]
  if (!cod && t.paid !== null && step('paid')) timeline.push({ at: toIsoDateTime(created + t.paid), status: 'paid' })
  if (ship) timeline.push({ at: toIsoDateTime(created + t.shipped), status: 'shipped', note: { ar: `سُلّم إلى ${ship.carrier}`, en: `Handed to ${ship.carrier}` } })
  if (step('delivered')) {
    timeline.push({
      at: toIsoDateTime(created + t.delivered),
      status: 'delivered',
      ...(cod ? { note: { ar: 'دُفع نقداً عند الاستلام', en: 'Paid in cash on delivery' } } : {}),
    })
  }
  if (step('returned')) timeline.push({ at: toIsoDateTime(created + t.returned), status: 'returned', note: { ar: 'استُلم المرتجع في المستودع', en: 'Return received at the warehouse' } })

  const detail: OrderDetailDto = {
    ...base,
    items,
    timeline,
    shippingAddress: { city: base.city, district: customer.district, line1: customer.addressLine },
    customerPhone: formatPhone(customer.phone),
  }
  if (ship) {
    detail.carrier = ship.carrier
    detail.trackingNumber = ship.trackingNumber
  }
  return detail
}
