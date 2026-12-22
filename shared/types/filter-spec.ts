import type { IsoDate } from './common'
import type {
  Channel, CollectionCode, CompareMode, CustomerSegment, Granularity, OrderStatus, PackType, PaymentMethod,
  RegionCode, StockStatus,
} from './enums'

/** Wire format: `sort=createdAt:desc` (repeatable). */
export interface SortSpec { field: string, dir: 'asc' | 'desc' }

/**
 * ONE spec for every endpoint; endpoints ignore fields that don't apply. Empty array = no restriction.
 * Parse/serialize only with shared/utils/filter-spec-query.ts.
 */
export interface FilterSpec {
  // global (filter store, persists across pages)
  from: IsoDate // inclusive, Riyadh-local
  to: IsoDate // inclusive, Riyadh-local
  compare: CompareMode
  channels: Channel[]
  regions: RegionCode[]
  collections: CollectionCode[]
  // page-level dimensions
  cities: string[]
  statuses: OrderStatus[]
  paymentMethods: PaymentMethod[]
  packTypes: PackType[]
  segments: CustomerSegment[]
  warehouses: string[]
  stockStatuses: StockStatus[]
  coupon?: string
  q?: string
  // list endpoints
  page: number // 1-based
  pageSize: number // ≤ 100
  sort: SortSpec[]
  granularity?: Granularity // series endpoints; auto if omitted
}
