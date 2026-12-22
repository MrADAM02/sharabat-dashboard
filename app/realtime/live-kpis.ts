// Folding live orders into the Overview KPIs. A live order counts when it falls inside the active
// filters; the event carries no lines, so a product-dimension filter (collections, pack types)
// can't be matched and such orders are left for the next fetch.
import type { IsoDate } from '#shared/types/common'
import type { KpiSummaryDto, KpiValue } from '#shared/types/dto/analytics'
import type { OrderListItemDto } from '#shared/types/dto/orders'
import type { FilterSpec } from '#shared/types/filter-spec'
import { changePct } from '#shared/utils/change-pct'

/** `today` is the demo's "today" (the dataset anchor date), the frame live events happen in. */
export function orderInSpec(order: OrderListItemDto, spec: FilterSpec, today: IsoDate): boolean {
  if (spec.from > today || spec.to < today) return false
  if (spec.collections.length || spec.packTypes.length) return false
  if (spec.channels.length && !spec.channels.includes(order.channel)) return false
  if (spec.regions.length && !spec.regions.includes(order.regionCode)) return false
  if (spec.cities.length && !spec.cities.includes(order.city)) return false
  if (spec.statuses.length && !spec.statuses.includes(order.status)) return false
  if (spec.paymentMethods.length && !spec.paymentMethods.includes(order.paymentMethod)) return false
  if (spec.coupon && order.couponCode !== spec.coupon) return false
  return true
}

export interface LiveTotals { revenue: number, orders: number, units: number }
export const emptyLiveTotals = (): LiveTotals => ({ revenue: 0, orders: 0, units: 0 })

export function addLiveOrder(totals: LiveTotals, order: OrderListItemDto): LiveTotals {
  return {
    revenue: Math.round((totals.revenue + order.total) * 100) / 100,
    orders: totals.orders + 1,
    units: totals.units + order.itemCount,
  }
}

const withValue = (kpi: KpiValue, value: number): KpiValue => ({ value, previous: kpi.previous, changePct: changePct(value, kpi.previous) })

/** The fetched KPIs plus live orders (revenue, orders, units, AOV; the rest wait for the next fetch). */
export function applyLiveTotals(kpis: KpiSummaryDto, live: LiveTotals): KpiSummaryDto {
  if (!live.orders) return kpis
  const revenue = kpis.revenue.value + live.revenue
  const orders = kpis.orders.value + live.orders
  return {
    ...kpis,
    revenue: withValue(kpis.revenue, Math.round(revenue * 100) / 100),
    orders: withValue(kpis.orders, orders),
    units: withValue(kpis.units, kpis.units.value + live.units),
    aov: withValue(kpis.aov, Math.round((revenue / orders) * 100) / 100),
  }
}
