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
