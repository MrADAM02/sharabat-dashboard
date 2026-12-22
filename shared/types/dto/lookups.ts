import type { IsoDate, IsoDateTime, LocalizedText } from '../common'
import type { Channel, CollectionCode, OrderStatus, PackType, PaymentMethod, RegionCode, SizeCode } from '../enums'

export interface LookupItem<C extends string = string> { code: C, name: LocalizedText }
export interface WarehouseDto { id: string, name: LocalizedText, city: string }

/** GET /api/lookups (cached client-side for the session). */
export interface LookupsDto {
  channels: LookupItem<Channel>[]
  paymentMethods: LookupItem<PaymentMethod>[]
  statuses: LookupItem<OrderStatus>[]
  collections: LookupItem<CollectionCode>[]
  packTypes: LookupItem<PackType>[]
  sizes: LookupItem<SizeCode>[]
  regions: (LookupItem<RegionCode> & { mapName: string })[]
  cities: (LookupItem & { regionCode: RegionCode })[]
  warehouses: WarehouseDto[]
  /** Coupon codes; `name` is the campaign. Added in M2 for the Orders coupon filter. */
  coupons: LookupItem[]
  dataset: { firstDate: IsoDate, anchorDate: IsoDate, generatedAt: IsoDateTime, seed: number }
}
