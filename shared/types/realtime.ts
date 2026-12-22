import type { IsoDateTime } from './common'
import type { InventoryRowDto } from './dto/products'
import type { OrderListItemDto } from './dto/orders'

/** Event names are identical to the future SignalR hub methods. */
export type RealtimeEvent =
  | { type: 'order.created', id: string, at: IsoDateTime, data: OrderListItemDto }
  | { type: 'order.shipped', id: string, at: IsoDateTime, data: { orderId: string, number: string, city: string, carrier: string } }
  | { type: 'stock.low', id: string, at: IsoDateTime, data: InventoryRowDto }

/** GET /api/activity returns the same shape. */
export type ActivityItemDto = RealtimeEvent
