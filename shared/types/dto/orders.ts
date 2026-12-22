import type { IsoDateTime, LocalizedText, Money } from '../common'
import type { Channel, CollectionCode, OrderStatus, PackType, PaymentMethod, RegionCode, SizeCode } from '../enums'

export interface OrderListItemDto {
  id: string
  number: string // "SH-104233"
  createdAt: IsoDateTime
  status: OrderStatus
  channel: Channel
  paymentMethod: PaymentMethod
  customerId: string
  customerName: string
  city: string
  regionCode: RegionCode
  itemCount: number
  couponCode?: string
  subtotal: Money
  discount: Money
  shipping: Money
  vat: Money
  total: Money
  costTotal?: Money // finance.view only
  grossProfit?: Money // finance.view only
}

export interface OrderItemDto {
  skuId: string
  skuCode: string
  productId: string
  productName: LocalizedText
  collection: CollectionCode
  size: SizeCode
  packType: PackType
  colorHex: string
  quantity: number
  unitPrice: Money
  lineTotal: Money
  unitCost?: Money // finance.view only
}

export interface OrderEventDto { at: IsoDateTime, status: OrderStatus, note?: LocalizedText }

export interface OrderDetailDto extends OrderListItemDto {
  items: OrderItemDto[]
  timeline: OrderEventDto[]
  shippingAddress: { city: string, district: string, line1: string } // masked without customers.pii
  customerPhone: string // masked without customers.pii
  carrier?: string
  trackingNumber?: string
}

/** GET /api/orders/status-counts (tabs). */
export type OrderStatusCountsDto = Record<OrderStatus, number>
