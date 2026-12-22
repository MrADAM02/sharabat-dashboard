// GET /api/activity: the latest events, in the same shapes the realtime hub will push. Pure (no h3);
// the handler redacts. "Now" is capped at the end of the dataset, and events after the real current
// time are left out, so the feed never shows the future on the build day.
import type { ActivityItemDto } from '#shared/types/realtime'
import { CHANNELS, PAYMENT_METHODS } from '#shared/utils/enum-values'
import { orderTimeline } from '#shared/utils/order-timeline'
import { hashString } from '#shared/utils/prng'
import { isoDateToDay, riyadhDayStartMs, toIsoDateTime } from '#shared/utils/riyadh-time'
import type { Db } from './hydrate'
import { orderNumber } from './hydrate'
import { inventoryRows } from './inventory'
import { shipment, toOrderListItem } from './order-dto'

const HOUR = 3_600_000
const COD = PAYMENT_METHODS.indexOf('cod')

export interface ActivityOptions {
  limit: number
  nowMs: number
  /** Include stock.low events (needs inventory.read). */
  inventory: boolean
}

/** The feed's "now": the real time, but never past the last moment of the dataset. */
export function activityCutoff(db: Db, nowMs: number): number {
  return Math.min(nowMs, riyadhDayStartMs(isoDateToDay(db.meta.anchorDate) + 1) - 1)
}

export function activityFeed(db: Db, options: ActivityOptions): ActivityItemDto[] {
  const o = db.orders
  const cutoff = activityCutoff(db, options.nowMs)
  const events: ActivityItemDto[] = []

  // Newest order placed at or before the cutoff.
  let last = o.count - 1
  while (last >= 0 && o.createdMs[last]! > cutoff) last--

  for (let i = last; i >= 0 && i > last - options.limit; i--) {
    const data = toOrderListItem(db, i)
    events.push({ type: 'order.created', id: `order.created:${data.id}`, at: data.createdAt, data })
  }

  // Shipping happens 10–40 h after the order, so the last few days cover every recent shipment.
  for (let i = last; i >= 0 && o.createdMs[i]! > cutoff - 4 * 24 * HOUR; i--) {
    const number = orderNumber(i)
    const shippedMs = o.createdMs[i]! + orderTimeline(number, o.payment[i] === COD).shipped
    if (shippedMs > cutoff) continue
    const { carrier } = shipment(db.reference.carriers, CHANNELS[o.channel[i]!]!, number)
    events.push({
      type: 'order.shipped',
      id: `order.shipped:${number}`,
      at: toIsoDateTime(shippedMs),
      data: { orderId: String(number), number: `SH-${number}`, city: db.reference.cities[o.city[i]!]!.code, carrier },
    })
  }

  if (options.inventory) {
    for (const row of inventoryRows(db)) {
      if (row.status === 'ok') continue
      // A stable "detected at" within the last 36 hours.
      const minutesAgo = hashString(`${row.skuCode}:${row.warehouseId}`) % (36 * 60)
      const at = Math.floor((cutoff - minutesAgo * 60_000) / 60_000) * 60_000
      events.push({ type: 'stock.low', id: `stock.low:${row.skuCode}:${row.warehouseId}`, at: toIsoDateTime(at), data: row })
    }
  }

  return events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? -1 : 1)).slice(0, options.limit)
}
