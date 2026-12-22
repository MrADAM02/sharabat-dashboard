// Shape of the generated dataset (server/data/dataset.js, written by `pnpm seed`).
// Compact on purpose: tuples and integer columns keep the Worker bundle small. Money is in halalas.
// Anything derivable (discount, shipping, VAT, totals, customer stats) is derived once at Worker
// startup by server/utils/db.ts instead of being stored.
import type { IsoDate, IsoDateTime, LocalizedText } from '../../shared/types/common'
import type { UserDto } from '../../shared/types/dto/access'
import type { LookupItem, WarehouseDto } from '../../shared/types/dto/lookups'
import type {
  Channel, CollectionCode, OrderStatus, PackType, PaymentMethod, RegionCode, SizeCode,
} from '../../shared/types/enums'

export interface EncodedCoupon {
  code: string
  campaign: LocalizedText
  discountType: 'percent' | 'fixed'
  /** Percent (e.g. 15) or fixed amount in halalas. */
  discountValue: number
  /** Minimum subtotal in halalas (0 = none). */
  minSubtotal: number
  from: IsoDate
  to: IsoDate
}

export interface EncodedProduct {
  id: string
  name: LocalizedText
  collection: CollectionCode
  colorway: LocalizedText
  colorHex: string
  status: 'active' | 'archived'
  description: LocalizedText
}

/** [productIndex, size, pack, priceHalalas, costHalalas, code, barcode] */
export type EncodedSku = [number, SizeCode, PackType, number, number, string, string]

/** [name, phone (05XXXXXXXX), cityIndex, district, addressLine, email, preferredChannelIndex] */
export type EncodedCustomer = [string, string, number, string, string, string, number]

/**
 * One entry per order in each column, sorted by time. Order number = ORDER_NUMBER_BASE + index.
 * Indexes refer to the reference lists (channel → CHANNELS order, etc.).
 */
export interface EncodedOrders {
  /** Seconds since the previous order (the first: since meta.startMs). */
  dt: number[]
  customer: number[]
  channel: number[]
  payment: number[]
  status: number[]
  /** Coupon index, or -1. */
  coupon: number[]
  /** Number of lines; the lines are consecutive in `itemSku`/`itemQty`. */
  lines: number[]
  itemSku: number[]
  itemQty: number[]
}

/** [skuIndex, warehouseIndex, onHand, reserved, reorderLevel, reorderQty] */
export type EncodedInventoryRow = [number, number, number, number, number, number]

export interface EncodedRegion extends LookupItem<RegionCode> { mapName: string }
export interface EncodedCity extends LookupItem { regionCode: RegionCode }

export interface EncodedDataset {
  version: 1
  meta: {
    seed: number
    firstDate: IsoDate
    anchorDate: IsoDate
    /** End of the generated window: the end of the anchor day, Riyadh time. */
    generatedAt: IsoDateTime
    startMs: number
    endMs: number
  }
  reference: {
    channels: LookupItem<Channel>[]
    paymentMethods: LookupItem<PaymentMethod>[]
    statuses: LookupItem<OrderStatus>[]
    collections: LookupItem<CollectionCode>[]
    packTypes: LookupItem<PackType>[]
    sizes: LookupItem<SizeCode>[]
    regions: EncodedRegion[]
    cities: EncodedCity[]
    warehouses: WarehouseDto[]
    /** Share of demand each warehouse fulfils (same order as `warehouses`), for days-of-cover. */
    warehouseShares: number[]
    carriers: Record<Channel, string[]>
    coupons: EncodedCoupon[]
    /** Order subtotal (halalas, after discount) from which shipping is free. */
    freeShippingFrom: number
    /** Flat shipping fee in halalas. */
    shippingFee: number
  }
  products: EncodedProduct[]
  skus: EncodedSku[]
  customers: EncodedCustomer[]
  orders: EncodedOrders
  inventory: EncodedInventoryRow[]
  users: UserDto[]
}

export const ORDER_NUMBER_BASE = 100001
