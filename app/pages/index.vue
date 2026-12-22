<script setup lang="ts">
// Overview: KPI cards, revenue trend, sales by channel, top products and recent activity. Every widget
// reads the same FilterSpec (global filters in the URL), so their totals agree.
import type { Granularity, Metric } from '#shared/types/enums'
import { CHANNELS, GRANULARITIES } from '#shared/utils/enum-values'
import { autoGranularity } from '#shared/utils/granularity'
import { addLiveOrder, applyLiveTotals, emptyLiveTotals, type LiveTotals, orderInSpec } from '~/realtime/live-kpis'
import { analyticsApi } from '~/services/api/analytics'

definePageMeta({ permission: 'dashboard.view' })

const { t } = useI18n()
useHead({ title: () => t('pages.overview.title') })

const { data: lookups, error: lookupsError, load: loadLookups, label } = useLookups()
const { spec, ctx, update } = useFilterSpec()
const { money, number, percent, compact, dateRange, list } = useFormat()
loadLookups().catch(() => {})

const ready = () => !!lookups.value
const watchOn = [spec, lookups]

// ---- data (one request per widget; sparklines skip the comparison)
const kpis = useApiQuery(signal => analyticsApi.kpis(spec.value, signal), { watch: watchOn, enabled: ready })
const revenue = useApiQuery(signal => analyticsApi.timeseries(spec.value, { metric: 'revenue' }, signal), { watch: watchOn, enabled: ready })
const SPARK_METRICS = ['orders', 'aov', 'units', 'newCustomers', 'returnRate'] as const satisfies readonly Metric[]
const sparks = useApiQuery(
  signal => Promise.all(SPARK_METRICS.map(metric => analyticsApi.timeseries({ ...spec.value, compare: 'none' }, { metric }, signal))),
  { watch: watchOn, enabled: ready },
)
const channels = useApiQuery(signal => analyticsApi.breakdown(spec.value, { by: 'channel', metric: 'revenue' }, signal), { watch: watchOn, enabled: ready })
const top = useApiQuery(signal => analyticsApi.topProducts(spec.value, 10, signal), { watch: watchOn, enabled: ready })
const activity = useApiQuery(signal => analyticsApi.activity(8, signal), { watch: [lookups], enabled: ready })

// ---- live updates: orders inside the filters are added to the fetched KPIs until the next fetch
const realtime = useRealtime()
const live = shallowRef<{ base: unknown, totals: LiveTotals }>({ base: undefined, totals: emptyLiveTotals() })
realtime.on('order.created', (e) => {
  const base = kpis.data.value
  if (!base || !orderInSpec(e.data, spec.value, ctx.value.today)) return
  const totals = live.value.base === base ? live.value.totals : emptyLiveTotals()
  live.value = { base, totals: addLiveOrder(totals, e.data) }
})
const kpiData = computed(() => {
  const k = kpis.data.value
  return k && live.value.base === k ? applyLiveTotals(k, live.value.totals) : k
})
// Count up to live values; jump (no animation) when a fetch replaces the base, or with reduced motion.
const motionPreference = usePreferredReducedMotion()
const reducedMotion = computed(() => motionPreference.value === 'reduce')
const settledBase = shallowRef<unknown>()
watch(() => kpis.data.value, k => nextTick(() => (settledBase.value = k)))
const animated = useTransition(
  computed(() => {
    const k = kpiData.value
    return k ? [k.revenue.value, k.orders.value, k.aov.value, k.units.value] : [0, 0, 0, 0]
  }),
  { duration: 700, disabled: computed(() => reducedMotion.value || settledBase.value !== kpis.data.value) },
)

// ---- KPI cards
const compareLabel = computed(() => (spec.value.compare === 'previousYear' ? t('kpi.previousYear') : t('kpi.previousPeriod')))
const sparkOf = (metric: (typeof SPARK_METRICS)[number]) =>
  sparks.data.value?.[SPARK_METRICS.indexOf(metric)]?.series[0]?.points.map(p => p.value)

const cards = computed(() => {
  const k = kpiData.value
  const [aRevenue, aOrders, aAov, aUnits] = animated.value as number[]
  const rev = revenue.data.value?.series[0]?.points.map(p => p.value)
  const card = (key: string, kpi: { value: number, previous: number | null, changePct: number | null } | undefined, fmt: (v: number) => string, spark?: number[], invert = false, shown?: number) => ({
    key,
    label: t(`kpi.${key}`),
    value: kpi ? fmt(shown ?? kpi.value) : undefined,
    previous: kpi && kpi.previous !== null ? fmt(kpi.previous) : null,
    changePct: kpi?.changePct ?? null,
    spark,
    invert,
  })
  const sar = (v: number) => money(v, { decimals: 0 })
  return [
    card('revenue', k?.revenue, sar, rev, false, aRevenue),
    card('orders', k?.orders, v => number(Math.round(v)), sparkOf('orders'), false, aOrders),
    card('aov', k?.aov, v => money(v), sparkOf('aov'), false, aAov),
    card('units', k?.units, v => number(Math.round(v)), sparkOf('units'), false, aUnits),
    card('newCustomers', k?.newCustomers, v => number(v), sparkOf('newCustomers')),
    card('returnRate', k?.returnRate, v => percent(v), sparkOf('returnRate'), true),
  ]
})

// ---- revenue chart
const granularityChoice = computed(() => spec.value.granularity ?? 'auto')
const effectiveGranularity = computed<Granularity>(() => revenue.data.value?.granularity ?? spec.value.granularity ?? autoGranularity(spec.value))
function setGranularity(value: unknown) {
  if (value === 'auto') update({ granularity: undefined })
  else if ((GRANULARITIES as readonly unknown[]).includes(value)) update({ granularity: value as Granularity })
}
const revenueEmpty = computed(() => !!revenue.data.value && revenue.data.value.series[0]!.points.every(p => p.value === 0))
const revenueSummary = computed(() => {
  const k = kpis.data.value
  return t('overview.revenue.summary', {
    range: dateRange(spec.value.from, spec.value.to),
    total: k ? money(k.revenue.value, { decimals: 0 }) : '…',
    granularity: t(`overview.granularity.${effectiveGranularity.value}`),
  })
})

// ---- activity: live events first, then the fetched history
const feedItems = computed(() => {
  const seen = new Set<string>()
  return [...realtime.events.value, ...(activity.data.value ?? [])]
    .filter(e => !seen.has(e.id) && seen.add(e.id))
    .slice(0, 8)
})

// ---- channels
const channelRows = computed(() => (channels.data.value?.rows ?? []).map(r => ({ ...r, label: label('channels', r.key) })))
const channelSummary = computed(() => list(channelRows.value.map(r => `${r.label} ${percent(r.share)}`)))
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.overview.title')" :description="t('pages.overview.description')" />
    <GlobalFilterBar />

    <ErrorState v-if="lookupsError && !lookups" :error="lookupsError" @retry="loadLookups" />

    <template v-else>
      <!-- KPI cards -->
      <section :aria-label="t('overview.kpis')" :aria-busy="kpis.pending.value">
        <ErrorState v-if="kpis.error.value" compact :error="kpis.error.value" @retry="kpis.refresh" />
        <div v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard
            v-for="c in cards"
            :key="c.key"
            :label="c.label"
            :value="c.value"
            :previous="c.previous"
            :change-pct="c.changePct"
            :spark="c.spark"
            :invert="c.invert"
            :class="kpis.pending.value && kpis.data.value ? 'opacity-70 transition-opacity' : ''"
          >
            <p v-if="c.key === 'revenue' && kpis.data.value?.grossMargin" class="flex items-center gap-2 text-xs text-muted-foreground">
              {{ t('kpi.grossMargin', { value: percent(kpis.data.value.grossMargin.value) }) }}
              <TrendBadge :change-pct="kpis.data.value.grossMargin.changePct" />
            </p>
          </KpiCard>
        </div>
        <p v-if="kpis.data.value" class="sr-only">{{ t('kpi.comparedWith', { label: compareLabel }) }}</p>
      </section>

      <div class="grid gap-4 lg:grid-cols-3">
        <!-- Revenue trend -->
        <Card class="lg:col-span-2">
          <CardHeader>
            <CardTitle>{{ t('overview.revenue.title') }}</CardTitle>
            <CardDescription class="tabular-nums">{{ dateRange(spec.from, spec.to) }}</CardDescription>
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
          <CardContent :aria-busy="revenue.pending.value">
            <ErrorState v-if="revenue.error.value" compact :error="revenue.error.value" @retry="revenue.refresh" />
            <Skeleton v-else-if="!revenue.data.value" class="h-72 w-full" />
            <EmptyState v-else-if="revenueEmpty" :title="t('overview.empty.title')" :body="t('overview.empty.body')" />
            <LazyTrendLineChart
              v-else
              :class="revenue.pending.value ? 'opacity-70 transition-opacity' : ''"
              :points="revenue.data.value.series[0]!.points"
              :previous="revenue.data.value.previous"
              :granularity="revenue.data.value.granularity"
              :current-label="t('overview.revenue.current')"
              :previous-label="compareLabel"
              :format="v => money(v)"
              :axis-format="v => compact(v)"
              :summary="revenueSummary"
            />
          </CardContent>
        </Card>

        <!-- Sales by channel -->
        <Card>
          <CardHeader>
            <CardTitle>{{ t('overview.channels.title') }}</CardTitle>
            <CardDescription>{{ t('overview.channels.description') }}</CardDescription>
          </CardHeader>
          <CardContent :aria-busy="channels.pending.value">
            <ErrorState v-if="channels.error.value" compact :error="channels.error.value" @retry="channels.refresh" />
            <div v-else-if="!channels.data.value" class="flex flex-col items-center gap-4">
              <Skeleton class="size-44 rounded-full" />
              <Skeleton v-for="n in 5" :key="n" class="h-4 w-full" />
            </div>
            <EmptyState v-else-if="!channelRows.length" :title="t('overview.empty.title')" />
            <ShareBreakdown
              v-else
              :class="channels.pending.value ? 'opacity-70 transition-opacity' : ''"
              :rows="channelRows"
              :color-keys="CHANNELS"
              :total="channels.data.value.total"
              :total-label="t('overview.channels.total')"
              :format="v => money(v, { decimals: 0 })"
              :total-format="v => money(v, { compact: true })"
              :summary="t('overview.channels.summary', { list: channelSummary })"
            />
          </CardContent>
        </Card>
      </div>

      <div class="grid gap-4 lg:grid-cols-3">
        <!-- Top products -->
        <Card class="lg:col-span-2">
          <CardHeader>
            <CardTitle>{{ t('overview.topProducts.title') }}</CardTitle>
            <CardDescription>{{ t('overview.topProducts.description') }}</CardDescription>
          </CardHeader>
          <CardContent :aria-busy="top.pending.value">
            <ErrorState v-if="top.error.value" compact :error="top.error.value" @retry="top.refresh" />
            <div v-else-if="!top.data.value" class="space-y-3">
              <Skeleton v-for="n in 6" :key="n" class="h-8 w-full" />
            </div>
            <EmptyState v-else-if="!top.data.value.length" :title="t('overview.empty.title')" />
            <TopProductsList
              v-else
              :class="top.pending.value ? 'opacity-70 transition-opacity' : ''"
              :items="top.data.value"
              :show-change="top.data.value.some(p => p.changePct !== null)"
            />
          </CardContent>
        </Card>

        <!-- Activity -->
        <Card>
          <CardHeader>
            <CardTitle>{{ t('overview.activity.title') }}</CardTitle>
            <CardDescription>{{ t('overview.activity.description') }}</CardDescription>
          </CardHeader>
          <CardContent>
            <ErrorState v-if="activity.error.value" compact :error="activity.error.value" @retry="activity.refresh" />
            <div v-else-if="!activity.data.value" class="space-y-4">
              <div v-for="n in 6" :key="n" class="flex gap-3">
                <Skeleton class="size-7 rounded-full" />
                <div class="flex-1 space-y-1.5">
                  <Skeleton class="h-4 w-full" />
                  <Skeleton class="h-3 w-16" />
                </div>
              </div>
            </div>
            <EmptyState v-else-if="!feedItems.length" :title="t('overview.activity.empty')" />
            <ActivityFeed v-else :items="feedItems" />
          </CardContent>
        </Card>
      </div>
    </template>
  </div>
</template>
