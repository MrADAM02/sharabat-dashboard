<script setup lang="ts">
// Customers: segment cards, top cities, cohort retention, and a customer table with a drawer
// (?customer=). Everything except the cohorts follows the global filters (customers with an order in
// the range); segments, order counts and LTV are lifetime values.
import { createColumnHelper } from '@tanstack/vue-table'
import type { CustomerListItemDto } from '#shared/types/dto/customers'
import type { CustomerSegment } from '#shared/types/enums'
import type { FilterSpec } from '#shared/types/filter-spec'
import { DEFAULT_CUSTOMER_SORT } from '#shared/utils/default-sort'
import { CUSTOMER_SEGMENTS } from '#shared/utils/enum-values'
import CustomerDetailSheet from '~/components/customers/CustomerDetailSheet.vue'
import SegmentBadge from '~/components/customers/SegmentBadge.vue'
import { analyticsApi } from '~/services/api/analytics'
import { customersApi } from '~/services/api/customers'

definePageMeta({ permission: 'customers.read' })

const { t } = useI18n()
useHead({ title: () => t('pages.customers.title') })

const route = useRoute()
const { data: lookups, error: lookupsError, load: loadLookups, label } = useLookups()
const { spec, update, setPageParam } = useFilterSpec()
const { money, number, date } = useFormat()
loadLookups().catch(() => {})

const ready = () => !!lookups.value
/** Widgets above the table ignore its paging, sorting, search and segment filter. */
const widgetSpec = computed<FilterSpec>(() => ({ ...spec.value, page: 1, pageSize: 25, sort: [], q: undefined, segments: [] }))
const widgetKey = computed(() => JSON.stringify(widgetSpec.value))

const list = useApiQuery(signal => customersApi.list(spec.value, signal), { watch: [spec, lookups], enabled: ready })
const segments = useApiQuery(signal => customersApi.segments(widgetSpec.value, signal), { watch: [widgetKey, lookups], enabled: ready })
const cities = useApiQuery(signal => analyticsApi.breakdown(widgetSpec.value, { by: 'city', metric: 'revenue' }, signal), { watch: [widgetKey, lookups], enabled: ready })
const cohorts = useApiQuery(signal => customersApi.cohorts(signal), { watch: [lookups], enabled: ready })

const topCities = computed(() => (cities.data.value?.rows ?? []).slice(0, 8).map(r => ({ ...r, label: label('cities', r.key) })))

// ---- table
const col = createColumnHelper<ServerTableFeatures, CustomerListItemDto>()
const columns = computed<ServerColumn<CustomerListItemDto>[]>(() => [
  col.accessor('name', {
    header: () => t('customers.columns.name'),
    cell: info => h('div', { class: 'min-w-36' }, [
      h('p', { class: 'font-medium' }, info.getValue()),
      // An inline LTR span keeps the number's digit order without pulling it to the left edge in RTL.
      h('p', { class: 'text-xs text-muted-foreground' }, h('span', { dir: 'ltr' }, info.row.original.phone)),
    ]),
  }),
  col.accessor('city', { header: () => t('customers.columns.city'), enableSorting: false, cell: info => label('cities', info.getValue()) }),
  col.accessor('segment', { header: () => t('customers.columns.segment'), enableSorting: false, cell: info => h(SegmentBadge, { segment: info.getValue() }) }),
  col.accessor('preferredChannel', { header: () => t('customers.columns.channel'), enableSorting: false, cell: info => label('channels', info.getValue()) }),
  col.accessor('orderCount', { header: () => t('customers.columns.orders'), cell: info => number(info.getValue()) }),
  col.accessor('ltv', { header: () => t('customers.columns.ltv'), cell: info => money(info.getValue(), { decimals: 0 }) }),
  col.accessor('firstOrderAt', { header: () => t('customers.columns.firstOrder'), cell: info => h('span', { class: 'whitespace-nowrap' }, date(info.getValue())) }),
  col.accessor('lastOrderAt', { header: () => t('customers.columns.lastOrder'), cell: info => h('span', { class: 'whitespace-nowrap' }, date(info.getValue())) }),
])
const table = useServerTable({ columns, result: list.data, spec, update, getRowId: row => row.id, defaultSort: DEFAULT_CUSTOMER_SORT })

// ---- filters
const segmentOptions = computed(() => CUSTOMER_SEGMENTS.map(s => ({ value: s, label: t(`segments.${s}`) })))
function toggleSegment(segment: CustomerSegment) {
  const current = spec.value.segments
  update({ segments: current.includes(segment) ? current.filter(s => s !== segment) : CUSTOMER_SEGMENTS.filter(s => s === segment || current.includes(s)) })
}
const filtered = computed(() => !!(spec.value.q || spec.value.segments.length))
const clear = () => update({ q: undefined, segments: [] })

const customerId = computed(() => (typeof route.query.customer === 'string' ? route.query.customer : undefined))
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.customers.title')" :description="t('pages.customers.description')" />
    <GlobalFilterBar :compare="false" />

    <ErrorState v-if="lookupsError && !lookups" :error="lookupsError" @retry="loadLookups().catch(() => {})" />

    <template v-else>
      <section :aria-label="t('customers.segmentsTitle')" :aria-busy="segments.pending.value">
        <ErrorState v-if="segments.error.value" compact :error="segments.error.value" @retry="segments.refresh" />
        <SegmentCards v-else :segments="segments.data.value" :selected="spec.segments" @toggle="toggleSegment" />
      </section>

      <div class="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>{{ t('customers.cities.title') }}</CardTitle>
            <CardDescription>{{ t('customers.cities.description') }}</CardDescription>
          </CardHeader>
          <CardContent :aria-busy="cities.pending.value">
            <ErrorState v-if="cities.error.value" compact :error="cities.error.value" @retry="cities.refresh" />
            <div v-else-if="!cities.data.value" class="space-y-3" aria-hidden="true">
              <Skeleton v-for="i in 6" :key="i" class="h-7 w-full" />
            </div>
            <EmptyState v-else-if="!topCities.length || cities.data.value.total === 0" :title="t('overview.empty.title')" />
            <RankedBars v-else :rows="topCities" :format="v => money(v, { decimals: 0 })" />
          </CardContent>
        </Card>

        <Card class="lg:col-span-2">
          <CardHeader>
            <CardTitle>{{ t('customers.cohorts.title') }}</CardTitle>
            <CardDescription>{{ t('customers.cohorts.description') }}</CardDescription>
          </CardHeader>
          <CardContent :aria-busy="cohorts.pending.value">
            <ErrorState v-if="cohorts.error.value" compact :error="cohorts.error.value" @retry="cohorts.refresh" />
            <Skeleton v-else-if="!cohorts.data.value" class="h-72 w-full" />
            <CohortHeatmap v-else :rows="cohorts.data.value" />
          </CardContent>
        </Card>
      </div>

      <Card class="gap-4 py-4">
        <CardContent class="flex flex-wrap items-center gap-2 px-4">
          <SearchBox :placeholder="t('customers.searchPlaceholder')" />
          <MultiSelectFilter :label="t('customers.filters.segment')" :options="segmentOptions" :model-value="spec.segments" @update:model-value="v => update({ segments: v as FilterSpec['segments'] })" />
          <Button v-if="filtered" variant="ghost" size="sm" @click="clear">
            {{ t('filters.clearAll') }}
          </Button>
        </CardContent>
        <DataTable
          :table="table"
          :loading="list.pending.value || !lookups"
          :error="list.error.value"
          :page="spec.page"
          :page-size="spec.pageSize"
          :numeric="['orderCount', 'ltv']"
          :label="t('customers.tableLabel')"
          interactive
          class="px-4"
          @retry="list.refresh"
          @row-click="row => setPageParam('customer', row.id)"
        >
          <template #empty>
            <EmptyState :title="t('customers.empty.title')" :body="t('customers.empty.body')">
              <Button v-if="filtered" variant="outline" size="sm" @click="clear">
                {{ t('filters.clearAll') }}
              </Button>
            </EmptyState>
          </template>
        </DataTable>
      </Card>
    </template>

    <CustomerDetailSheet :customer-id="customerId" @close="setPageParam('customer', undefined)" />
  </div>
</template>
