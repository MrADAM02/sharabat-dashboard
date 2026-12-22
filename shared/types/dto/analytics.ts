import type { IsoDate, LocalizedText, Money } from '../common'
import type { CollectionCode, Granularity, Metric } from '../enums'

// Number conventions: money is SAR (2 dp); `share` and rate values (returnRate, grossMargin) are ratios
// 0–1; fields named `…Pct` are percentages (12.5 = +12.5 %), 1 dp, null when there is nothing to compare.
// Revenue = VAT-inclusive order totals of every order placed in the range (returns show up in returnRate).
// With a product filter (collections/packTypes) or a product dimension, revenue is line-level instead:
// matching lines after a pro-rata share of the order discount, without shipping.

export interface DateRange { from: IsoDate, to: IsoDate }
export interface KpiValue { value: number, previous: number | null, changePct: number | null }

export interface KpiSummaryDto {
  range: DateRange
  compareRange: DateRange | null
  revenue: KpiValue
  orders: KpiValue
  aov: KpiValue
  units: KpiValue
  newCustomers: KpiValue
  returnRate: KpiValue
  grossMargin?: KpiValue // finance.view only
}

export interface SeriesPoint { bucket: IsoDate, value: number } // bucket = period start (Riyadh)

/** `splitBy` values for GET /analytics/timeseries (order-level dimensions only). */
export type SeriesSplit = 'channel' | 'paymentMethod' | 'status' | 'region'

export interface TimeSeriesDto {
  metric: Metric
  granularity: Granularity
  series: { key: string, points: SeriesPoint[] }[] // key 'total' or split value (e.g. channel)
  previous?: SeriesPoint[] // index-aligned to current; omitted without a split-free compare range inside the data
}

export type BreakdownDimension = 'channel' | 'region' | 'city' | 'paymentMethod' | 'collection' | 'packType' | 'coupon' | 'segment' | 'status'

export interface BreakdownDto {
  dimension: BreakdownDimension
  metric: Metric
  total: number
  rows: { key: string, value: number, share: number, previous: number | null }[]
}

export interface TopProductDto {
  productId: string
  name: LocalizedText
  /** Products share names across colourways ("Classic Crew"), so lists show both. */
  colorway: LocalizedText
  collection: CollectionCode
  colorHex: string
  units: number
  revenue: Money
  changePct: number | null
}

export interface CouponPerformanceDto {
  code: string
  campaign: LocalizedText
  discountType: 'percent' | 'fixed'
  discountValue: number
  orders: number
  revenue: Money
  discountTotal: Money
  aov: Money
}
