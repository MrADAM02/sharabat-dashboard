import type { IsoDate, LocalizedText, Money } from '../common'
import type { CollectionCode, Granularity, Metric } from '../enums'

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

export interface TimeSeriesDto {
  metric: Metric
  granularity: Granularity
  series: { key: string, points: SeriesPoint[] }[] // key 'total' or split value (e.g. channel)
  previous?: SeriesPoint[] // index-aligned to current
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
