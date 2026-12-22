import type { PagedResult } from '#shared/types/common'
import type { BreakdownDimension, BreakdownDto, CouponPerformanceDto, KpiSummaryDto, SeriesSplit, TimeSeriesDto, TopProductDto } from '#shared/types/dto/analytics'
import type { Metric } from '#shared/types/enums'
import type { FilterSpec } from '#shared/types/filter-spec'
import type { ActivityItemDto } from '#shared/types/realtime'
import { apiFetch, specQuery } from './client'

/** List-only keys the analytics endpoints don't use. */
const NOT_ANALYTICS: (keyof FilterSpec)[] = ['page', 'pageSize', 'sort']

export const analyticsApi = {
  kpis: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<KpiSummaryDto>('/analytics/kpis', { query: specQuery(spec, [...NOT_ANALYTICS, 'granularity']), signal }),

  timeseries: (spec: FilterSpec, params: { metric: Metric, splitBy?: SeriesSplit }, signal?: AbortSignal) =>
    apiFetch<TimeSeriesDto>('/analytics/timeseries', { query: { ...specQuery(spec, NOT_ANALYTICS), ...params }, signal }),

  breakdown: (spec: FilterSpec, params: { by: BreakdownDimension, metric: Metric }, signal?: AbortSignal) =>
    apiFetch<BreakdownDto>('/analytics/breakdown', { query: { ...specQuery(spec, [...NOT_ANALYTICS, 'granularity']), ...params }, signal }),

  topProducts: (spec: FilterSpec, limit: number, signal?: AbortSignal) =>
    apiFetch<TopProductDto[]>('/analytics/top-products', { query: { ...specQuery(spec, [...NOT_ANALYTICS, 'granularity']), limit: String(limit) }, signal }),

  /** Coupon performance (marketing.view); paged and sortable. */
  coupons: (spec: FilterSpec, signal?: AbortSignal) =>
    apiFetch<PagedResult<CouponPerformanceDto>>('/analytics/coupons', { query: specQuery(spec, ['granularity', 'coupon']), signal }),

  activity: (limit: number, signal?: AbortSignal) =>
    apiFetch<ActivityItemDto[]>('/activity', { query: { limit: String(limit) }, signal }),
}
