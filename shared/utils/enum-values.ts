// Runtime lists of the contract's string enums (shared/types/enums.ts), in display order.
// `allOf<T>()` fails to compile if a value of T is missing, so these can't drift from the types.
import type {
  Channel, CollectionCode, CompareMode, CustomerSegment, Granularity, Metric, OrderStatus, PackType, PaymentMethod,
  RoleId, SizeCode, StockStatus,
} from '../types/enums'
import type { BreakdownDimension, SeriesSplit } from '../types/dto/analytics'

function allOf<T extends string>() {
  return <const A extends readonly T[]>(values: A & ([T] extends [A[number]] ? unknown : 'missing enum value')) => values
}

export const CHANNELS = allOf<Channel>()(['website', 'salla', 'noon', 'amazon', 'social'])
export const ORDER_STATUSES = allOf<OrderStatus>()(['pending', 'paid', 'shipped', 'delivered', 'returned'])
export const PAYMENT_METHODS = allOf<PaymentMethod>()(['mada', 'applePay', 'tabby', 'tamara', 'cod'])
export const COLLECTIONS = allOf<CollectionCode>()(['classic', 'sports', 'funky', 'kids', 'ankle', 'crew', 'noShow'])
export const PACK_TYPES = allOf<PackType>()(['single', 'pack3', 'pack5', 'giftBox'])
export const SIZES = allOf<SizeCode>()(['kidsS', 'kidsM', 'kidsL', 's', 'm', 'l', 'xl'])
export const CUSTOMER_SEGMENTS = allOf<CustomerSegment>()(['new', 'returning', 'vip'])
/** Segment rule (lifetime): new = 1 order, returning = 2–4, vip = VIP_MIN_ORDERS+ or LTV over VIP_MIN_LTV_SAR. */
export const VIP_MIN_ORDERS = 5
export const VIP_MIN_LTV_SAR = 1500
export const STOCK_STATUSES = allOf<StockStatus>()(['ok', 'low', 'out'])
export const ROLE_IDS = allOf<RoleId>()(['admin', 'storeManager', 'marketing', 'support'])
export const GRANULARITIES = allOf<Granularity>()(['day', 'week', 'month'])
export const COMPARE_MODES = allOf<CompareMode>()(['previousPeriod', 'previousYear', 'none'])
export const METRICS = allOf<Metric>()(['revenue', 'orders', 'units', 'aov', 'grossProfit', 'newCustomers', 'returnRate'])
export const BREAKDOWN_DIMENSIONS = allOf<BreakdownDimension>()(
  ['channel', 'region', 'city', 'paymentMethod', 'collection', 'packType', 'coupon', 'segment', 'status'],
)
export const SERIES_SPLITS = allOf<SeriesSplit>()(['channel', 'paymentMethod', 'status', 'region'])

export function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (values as readonly string[]).includes(value)
}
