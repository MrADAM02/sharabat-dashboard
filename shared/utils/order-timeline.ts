// How long each step of an order takes. The seed uses it to decide an order's status at generation
// time; the server uses it to rebuild the order's timeline. Both must agree, so it lives here and is
// derived only from the order number.
import type { OrderStatus } from '../types/enums'
import { mulberry32 } from './prng'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

export interface OrderTimeline {
  /** Offsets from createdAt in ms. `paid` is null for cash on delivery (paid at delivery). */
  paid: number | null
  shipped: number
  delivered: number
  returned: number
}

export function orderTimeline(orderNumber: number, cashOnDelivery: boolean): OrderTimeline {
  const rand = mulberry32(orderNumber * 2654435761)
  const paid = cashOnDelivery ? null : Math.round((1 + rand() * 29) * MINUTE)
  const shipped = Math.round((10 + rand() * 30) * HOUR)
  const delivered = shipped + Math.round((20 + rand() * 76) * HOUR)
  const returned = delivered + Math.round((3 + rand() * 9) * 24 * HOUR)
  return { paid, shipped, delivered, returned }
}

/** Status of an order at `atMs`. `willReturn` marks orders the customer sends back once delivered. */
export function orderStatusAt(createdMs: number, timeline: OrderTimeline, willReturn: boolean, atMs: number): OrderStatus {
  const age = atMs - createdMs
  if (willReturn && age >= timeline.returned) return 'returned'
  if (age >= timeline.delivered) return 'delivered'
  if (age >= timeline.shipped) return 'shipped'
  if (timeline.paid !== null && age >= timeline.paid) return 'paid'
  return 'pending'
}
