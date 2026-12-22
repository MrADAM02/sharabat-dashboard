<script setup lang="ts">
// Analytics: revenue by region (map, lazy ECharts), channel trend, pack and payment mix, and coupon
// performance. Every widget follows the global filters.
import { createColumnHelper } from '@tanstack/vue-table'
import type { BreakdownDimension, CouponPerformanceDto } from '#shared/types/dto/analytics'
import type { Granularity, Metric } from '#shared/types/enums'
import type { FilterSpec } from '#shared/types/filter-spec'
import { DEFAULT_COUPON_SORT } from '#shared/utils/default-sort'
import { CHANNELS, GRANULARITIES, PACK_TYPES, PAYMENT_METHODS } from '#shared/utils/enum-values'
import { analyticsApi } from '~/services/api/analytics'

definePageMeta({ permission: 'analytics.view' })

const { t } = useI18n()
useHead({ title: () => t('pages.analytics.title') })

const { data: lookups, error: lookupsError, load: loadLookups, label, text } = useLookups()
const { spec, update } = useFilterSpec()
const { money, number, compact, percent, dateRange, list } = useFormat()
loadLookups().catch(() => {})

const ready = () => !!lookups.value
/** Charts ignore the coupon table's paging and sort. */
const chartSpec = computed<FilterSpec>(() => ({ ...spec.value, page: 1, pageSize: 25, sort: [] }))
const chartKey = computed(() => JSON.stringify(chartSpec.value))
const watchOn = [chartKey, lookups]

// ---- map
type MapMetric = Extract<Metric, 'revenue' | 'orders' | 'units'>
const MAP_METRICS: MapMetric[] = ['revenue', 'orders', 'units']
const mapMetric = ref<MapMetric>('revenue')
const regions = useApiQuery(signal => analyticsApi.breakdown(chartSpec.value, { by: 'region', metric: mapMetric.value }, signal), { watch: [...watchOn, mapMetric], enabled: ready })
const formatMetric = (v: number) => (mapMetric.value === 'revenue' ? money(v, { decimals: 0 }) : number(v))
const regionRows = computed(() => (regions.data.value?.rows ?? []).map((r) => {
  const region = lookups.value?.regions.find(x => x.code === r.key)
  return { ...r, mapName: region?.mapName ?? r.key, label: region ? text(region.name) : r.key }
}))
const regionSummary = computed(() => t('analytics.map.summary', {
  metric: t(`analytics.metrics.${mapMetric.value}`),
  list: list(regionRows.value.slice(0, 5).map(r => `${r.label} ${percent(r.share)}`)),
}))
function setMapMetric(value: unknown) {
  if ((MAP_METRICS as unknown[]).includes(value)) mapMetric.value = value as MapMetric
}

// ---- channel trend
const trend = useApiQuery(signal => analyticsApi.timeseries(chartSpec.value, { metric: 'revenue', splitBy: 'channel' }, signal), { watch: watchOn, enabled: ready })
const trendSeries = computed(() => (trend.data.value?.series ?? []).map(s => ({ ...s, label: label('channels', s.key) })))
const trendEmpty = computed(() => trendSeries.value.every(s => s.points.every(p => p.value === 0)))
const trendGranularity = computed<Granularity>(() => trend.data.value?.granularity ?? 'day')
const granularityChoice = computed(() => spec.value.granularity ?? 'auto')
function setGranularity(value: unknown) {
  if (value === 'auto') update({ granularity: undefined })
  else if ((GRANULARITIES as readonly unknown[]).includes(value)) update({ granularity: value as Granularity })
}
const trendSummary = computed(() => t('analytics.channelTrend.summary', {
  range: dateRange(spec.value.from, spec.value.to),
  granularity: t(`overview.granularity.${trendGranularity.value}`),
}))

// ---- mixes
function mix(by: BreakdownDimension, lookup: 'packTypes' | 'paymentMethods') {
  const query = useApiQuery(signal => analyticsApi.breakdown(chartSpec.value, { by, metric: 'revenue' }, signal), { watch: watchOn, enabled: ready })
  const rows = computed(() => (query.data.value?.rows ?? []).filter(r => r.value > 0).map(r => ({ ...r, label: label(lookup, r.key) })))
  const summary = computed(() => lookup === 'packTypes'
    ? t('analytics.packMix.summary', { list: listOf(rows.value) })
    : t('analytics.paymentMix.summary', { list: listOf(rows.value) }))
  return { query, rows, summary }
}
const listOf = (rows: { label: string, share: number }[]) => list(rows.map(r => `${r.label} ${percent(r.share)}`))
const packMix = mix('packType', 'packTypes')
const paymentMix = mix('paymentMethod', 'paymentMethods')
const mixes = computed(() => [
  { key: 'packMix', data: packMix, colorKeys: PACK_TYPES as readonly string[] },
  { key: 'paymentMix', data: paymentMix, colorKeys: PAYMENT_METHODS as readonly string[] },
])

// ---- coupons (marketing.view; the card isn't shown without it, and the API would answer 403)
const { can } = useCan()
const coupons = useApiQuery(signal => analyticsApi.coupons(spec.value, signal), { watch: [spec, lookups], enabled: () => ready() && can('marketing.view') })
const col = createColumnHelper<ServerTableFeatures, CouponPerformanceDto>()
const columns = computed<ServerColumn<CouponPerformanceDto>[]>(() => [
  col.accessor('code', {
    header: () => t('analytics.coupons.columns.code'),
    cell: info => h('div', { class: 'min-w-36' }, [
      h('p', { class: 'font-medium', dir: 'ltr' }, info.getValue()),
      h('p', { class: 'text-xs text-muted-foreground' }, text(info.row.original.campaign)),
    ]),
  }),
  col.accessor('discountValue', {
    header: () => t('analytics.coupons.columns.discount'),
    enableSorting: false,
    cell: info => (info.row.original.discountType === 'percent' ? percent(info.getValue() / 100) : money(info.getValue(), { decimals: 0 })),
  }),
  col.accessor('orders', { header: () => t('analytics.coupons.columns.orders'), cell: info => number(info.getValue()) }),
  col.accessor('revenue', { header: () => t('analytics.coupons.columns.revenue'), cell: info => money(info.getValue(), { decimals: 0 }) }),
  col.accessor('discountTotal', { header: () => t('analytics.coupons.columns.discountTotal'), cell: info => money(info.getValue(), { decimals: 0 }) }),
  col.accessor('aov', { header: () => t('analytics.coupons.columns.aov'), cell: info => money(info.getValue()) }),
])
const table = useServerTable({ columns, result: coupons.data, spec, update, getRowId: row => row.code, defaultSort: DEFAULT_COUPON_SORT })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.analytics.title')" :description="t('pages.analytics.description')" />
    <GlobalFilterBar :compare="false" />

    <ErrorState v-if="lookupsError && !lookups" :error="lookupsError" @retry="loadLookups().catch(() => {})" />

    <template v-else>
      <!-- Regions -->
      <Card>
        <CardHeader>
          <CardTitle>{{ t('analytics.map.title') }}</CardTitle>
          <CardDescription class="tabular-nums">{{ dateRange(spec.from, spec.to) }}</CardDescription>
          <CardAction>
            <Select :model-value="mapMetric" @update:model-value="setMapMetric">
              <SelectTrigger size="sm" :aria-label="t('analytics.map.metric')">
                <SelectValue>{{ t(`analytics.metrics.${mapMetric}`) }}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="m in MAP_METRICS" :key="m" :value="m">
                  {{ t(`analytics.metrics.${m}`) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </CardAction>
        </CardHeader>
        <CardContent :aria-busy="regions.pending.value">
          <ErrorState v-if="regions.error.value" compact :error="regions.error.value" @retry="regions.refresh" />
          <div v-else-if="!regions.data.value" class="grid gap-6 lg:grid-cols-5" aria-hidden="true">
            <Skeleton class="h-80 lg:col-span-3" />
            <div class="space-y-3 lg:col-span-2">
              <Skeleton v-for="i in 8" :key="i" class="h-7 w-full" />
            </div>
          </div>
          <EmptyState v-else-if="regions.data.value.total === 0" :title="t('overview.empty.title')" :body="t('overview.empty.body')" />
          <div v-else class="grid gap-6 lg:grid-cols-5" :class="regions.pending.value ? 'opacity-70 transition-opacity' : ''">
            <LazySaudiRegionsMap class="lg:col-span-3" :rows="regionRows" :format="formatMetric" :summary="regionSummary" />
            <RankedBars class="lg:col-span-2" :rows="regionRows" :format="formatMetric" />
          </div>
        </CardContent>
      </Card>

      <!-- Channel trend -->
      <Card>
        <CardHeader>
          <CardTitle>{{ t('analytics.channelTrend.title') }}</CardTitle>
          <CardDescription>{{ t('analytics.channelTrend.description') }}</CardDescription>
          <CardAction>
            <Select :model-value="granularityChoice" @update:model-value="setGranularity">
              <SelectTrigger size="sm" :aria-label="t('overview.granularity.label')">
                <SelectValue>{{ t(`overview.granularity.${granularityChoice}`) }}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="g in ['auto', ...GRANULARITIES]" :key="g" :value="g">
                  {{ t(`overview.granularity.${g}`) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </CardAction>
        </CardHeader>
        <CardContent :aria-busy="trend.pending.value">
          <ErrorState v-if="trend.error.value" compact :error="trend.error.value" @retry="trend.refresh" />
          <Skeleton v-else-if="!trend.data.value" class="h-80 w-full" />
          <EmptyState v-else-if="trendEmpty" :title="t('overview.empty.title')" :body="t('overview.empty.body')" />
          <LazyStackedBarChart
            v-else
            :class="trend.pending.value ? 'opacity-70 transition-opacity' : ''"
            :series="trendSeries"
            :color-keys="CHANNELS"
            :granularity="trendGranularity"
            :format="v => money(v, { decimals: 0 })"
            :axis-format="v => compact(v)"
            :summary="trendSummary"
          />
        </CardContent>
      </Card>

      <!-- Pack and payment mix -->
      <div class="grid gap-4 md:grid-cols-2">
        <Card v-for="m in mixes" :key="m.key">
          <CardHeader>
            <CardTitle>{{ t(`analytics.${m.key}.title`) }}</CardTitle>
            <CardDescription>{{ t(`analytics.${m.key}.description`) }}</CardDescription>
          </CardHeader>
          <CardContent :aria-busy="m.data.query.pending.value">
            <ErrorState v-if="m.data.query.error.value" compact :error="m.data.query.error.value" @retry="m.data.query.refresh" />
            <div v-else-if="!m.data.query.data.value" class="flex flex-col items-center gap-4" aria-hidden="true">
              <Skeleton class="size-44 rounded-full" />
              <Skeleton v-for="n in 4" :key="n" class="h-4 w-full" />
            </div>
            <EmptyState v-else-if="!m.data.rows.value.length" :title="t('overview.empty.title')" />
            <ShareBreakdown
              v-else
              :class="m.data.query.pending.value ? 'opacity-70 transition-opacity' : ''"
              :rows="m.data.rows.value"
              :color-keys="m.colorKeys"
              :total="m.data.query.data.value.total"
              :total-label="t('overview.channels.total')"
              :format="v => money(v, { decimals: 0 })"
              :total-format="v => money(v, { compact: true })"
              :summary="m.data.summary.value"
            />
          </CardContent>
        </Card>
      </div>

      <!-- Coupons -->
      <Card v-if="can('marketing.view')" class="gap-4 py-4">
        <CardHeader class="px-4">
          <CardTitle>{{ t('analytics.coupons.title') }}</CardTitle>
          <CardDescription>{{ t('analytics.coupons.description') }}</CardDescription>
        </CardHeader>
        <DataTable
          :table="table"
          :loading="coupons.pending.value || !lookups"
          :error="coupons.error.value"
          :page="spec.page"
          :page-size="spec.pageSize"
          :numeric="['discountValue', 'orders', 'revenue', 'discountTotal', 'aov']"
          :label="t('analytics.coupons.title')"
          class="px-4"
          @retry="coupons.refresh"
        >
          <template #empty>
            <EmptyState :title="t('analytics.coupons.empty.title')" :body="t('analytics.coupons.empty.body')" />
          </template>
        </DataTable>
      </Card>
    </template>
  </div>
</template>
