import type { IsoDateTime, Money } from '../common'
import type { Channel, CollectionCode, CustomerSegment, RegionCode } from '../enums'
import type { OrderListItemDto } from './orders'

export interface CustomerListItemDto {
  id: string
  name: string // as entered: ~70% Arabic script, ~30% Latin
  phone: string // "05X XXX 1234" unless customers.pii
  city: string
  regionCode: RegionCode
  segment: CustomerSegment
  preferredChannel: Channel
  firstOrderAt: IsoDateTime
  lastOrderAt: IsoDateTime
  orderCount: number
  ltv: Money
}

export interface CustomerDetailDto extends CustomerListItemDto {
  email?: string // customers.pii only
  favouriteCollection: CollectionCode
  recentOrders: OrderListItemDto[]
}

/** cohort "2026-03"; retention[m] = share of the cohort ordering in month +m. */
export interface CohortRowDto { cohort: string, size: number, retention: number[] }

/**
 * GET /api/customers/segments: customers active in the range (at least one matching order), per
 * segment. Segments are lifetime (new = 1 order, returning = 2–4, vip = 5+ or LTV over 1,500 SAR).
 * Added in M4 for the segment cards.
 */
export interface CustomerSegmentDto {
  segment: CustomerSegment
  customers: number
  /** Share of active customers, 0–1. */
  share: number
  /** Average lifetime value of these customers. */
  avgLtv: Money
  /** Their order totals in the range. */
  revenue: Money
}
