<script setup lang="ts">
import { Download, FileSpreadsheet, FileText, Search, X } from '@lucide/vue'
import { createColumnHelper } from '@tanstack/vue-table'
import { toast } from 'vue-sonner'
import type { OrderListItemDto } from '#shared/types/dto/orders'
import type { OrderStatus } from '#shared/types/enums'
import type { FilterSpec } from '#shared/types/filter-spec'
import { CHANNELS, PAYMENT_METHODS } from '#shared/utils/enum-values'
import OrderStatusBadge from '~/components/orders/OrderStatusBadge.vue'
import { ordersApi } from '~/services/api/orders'
import { DEFAULT_ORDER_SORT } from '#shared/utils/default-sort'

const { t } = useI18n()
useHead({ title: () => t('pages.orders.title') })

const route = useRoute()
const { data: lookups, error: lookupsError, load: loadLookups, label, text } = useLookups()
const { spec, ctx, update, setPageParam } = useFilterSpec()
const { money, dateTime, number } = useFormat()
loadLookups().catch(() => {})

const ready = () => !!lookups.value

// ---- data
const list = useApiQuery(signal => ordersApi.list(spec.value, signal), { watch: [spec, lookups], enabled: ready })
/** Counts ignore the status tab, so only refetch them when something else changes. */
const countsKey = computed(() => JSON.stringify({ ...spec.value, statuses: [], page: 1, pageSize: 25, sort: [] }))
const counts = useApiQuery(signal => ordersApi.statusCounts(spec.value, signal), { watch: [countsKey, lookups], enabled: ready })

// ---- table
const hasFinance = computed(() => list.data.value?.items.some(o => o.grossProfit !== undefined) ?? false)
const col = createColumnHelper<ServerTableFeatures, OrderListItemDto>()
const columns = computed<ServerColumn<OrderListItemDto>[]>(() => [
  col.accessor('number', {
    header: () => t('orders.columns.number'),
    cell: info => h('span', { class: 'font-medium text-link' }, info.getValue()),
  }),
  col.accessor('createdAt', {
    header: () => t('orders.columns.createdAt'),
    cell: info => h('span', { class: 'whitespace-nowrap' }, dateTime(info.getValue(), 'short')),
  }),
  col.accessor('customerName', {
    header: () => t('orders.columns.customer'),
    cell: info => h('div', { class: 'min-w-36' }, [
      h('p', { class: 'font-medium' }, info.getValue()),
      h('p', { class: 'text-xs text-muted-foreground' }, label('cities', info.row.original.city)),
    ]),
  }),
  col.accessor('channel', { header: () => t('orders.columns.channel'), cell: info => label('channels', info.getValue()) }),
  col.accessor('paymentMethod', {
    header: () => t('orders.columns.payment'),
    enableSorting: false,
    cell: info => label('paymentMethods', info.getValue()),
  }),
  col.accessor('status', { header: () => t('orders.columns.status'), cell: info => h(OrderStatusBadge, { status: info.getValue() }) }),
  col.accessor('itemCount', { header: () => t('orders.columns.items'), cell: info => number(info.getValue()) }),
  col.accessor('total', { header: () => t('orders.columns.total'), cell: info => money(info.getValue()) }),
  ...(hasFinance.value
    ? [col.accessor('grossProfit', {
        header: () => t('orders.columns.grossProfit'),
        enableSorting: false,
        cell: info => (info.getValue() === undefined ? '' : money(info.getValue()!)),
      })]
    : []),
])

const table = useServerTable({
  columns,
  result: list.data,
  spec,
  update,
  getRowId: row => row.id,
  defaultSort: DEFAULT_ORDER_SORT,
})

// ---- filters
const statusTab = computed<OrderStatus | 'all'>(() => (spec.value.statuses.length === 1 ? spec.value.statuses[0]! : 'all'))
const search = ref(spec.value.q ?? '')
watch(() => spec.value.q, q => (search.value = q ?? ''))
const applySearch = useDebounceFn((value: string) => update({ q: value.trim() || undefined }), 300)

const options = computed(() => ({
  channels: CHANNELS.map(c => ({ value: c, label: label('channels', c) })),
  paymentMethods: PAYMENT_METHODS.map(p => ({ value: p, label: label('paymentMethods', p) })),
  cities: (lookups.value?.cities ?? []).map(c => ({ value: c.code, label: text(c.name) })),
  coupons: (lookups.value?.coupons ?? []).map(c => ({ value: c.code, label: c.code, hint: text(c.name) })),
}))

interface Chip { key: string, text: string, clear: () => void }
const chips = computed<Chip[]>(() => {
  const s = spec.value
  const out: Chip[] = []
  const many = (key: 'channels' | 'paymentMethods' | 'cities', list: 'channels' | 'paymentMethods' | 'cities') => {
    for (const v of s[key]) out.push({ key: `${key}:${v}`, text: label(list, v), clear: () => update({ [key]: s[key].filter(x => x !== v) } as Partial<FilterSpec>) })
  }
  many('channels', 'channels')
  many('paymentMethods', 'paymentMethods')
  many('cities', 'cities')
  if (s.coupon) out.push({ key: 'coupon', text: s.coupon, clear: () => update({ coupon: undefined }) })
  if (s.q) out.push({ key: 'q', text: `“${s.q}”`, clear: () => update({ q: undefined }) })
  return out
})
const clearAll = () => update({ channels: [], paymentMethods: [], cities: [], coupon: undefined, q: undefined, statuses: [] })

// ---- drawer (?order=)
const orderId = computed(() => (typeof route.query.order === 'string' ? route.query.order : undefined))
const openOrder = (row: OrderListItemDto) => setPageParam('order', row.id)

// ---- export
const exporter = useOrderExport()
async function exportAs(format: 'csv' | 'xlsx') {
  try {
    const count = await exporter.run(format, spec.value)
    toast.success(t('orders.exported', { count: number(count) }))
  }
  catch (e) {
    toast.error(t('orders.exportFailed'), { description: (e as Error).message })
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.orders.title')" :description="t('pages.orders.description')">
      <template #actions>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="outline" :disabled="!lookups || !!exporter.busy.value">
              <Download data-icon="inline-start" aria-hidden="true" />
              {{ exporter.busy.value ? t('orders.exporting') : t('orders.export') }}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem @select="exportAs('csv')">
              <FileText aria-hidden="true" /> {{ t('orders.exportCsv') }}
            </DropdownMenuItem>
            <DropdownMenuItem @select="exportAs('xlsx')">
              <FileSpreadsheet aria-hidden="true" /> {{ t('orders.exportXlsx') }}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </template>
    </PageHeader>

    <Card v-if="lookupsError">
      <CardContent>
        <ErrorState :error="lookupsError" @retry="loadLookups().catch(() => {})" />
      </CardContent>
    </Card>

    <template v-else>
      <OrderStatusTabs
        :model-value="statusTab"
        :counts="counts.data.value"
        @update:model-value="v => update({ statuses: v === 'all' ? [] : [v] })"
      />

      <Card class="gap-4 py-4">
        <CardContent class="space-y-3 px-4">
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative w-full sm:w-64">
              <Search class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                v-model="search"
                type="search"
                class="h-8 ps-8"
                :placeholder="t('orders.searchPlaceholder')"
                :aria-label="t('orders.searchPlaceholder')"
                @update:model-value="v => applySearch(String(v))"
              />
            </div>
            <RangePresetSelect
              v-if="lookups"
              :from="spec.from"
              :to="spec.to"
              :today="ctx.today"
              :first-date="lookups.dataset.firstDate"
              @change="range => update(range)"
            />
            <MultiSelectFilter :label="t('orders.filters.channel')" :options="options.channels" :model-value="spec.channels" @update:model-value="v => update({ channels: v as FilterSpec['channels'] })" />
            <MultiSelectFilter :label="t('orders.filters.payment')" :options="options.paymentMethods" :model-value="spec.paymentMethods" @update:model-value="v => update({ paymentMethods: v as FilterSpec['paymentMethods'] })" />
            <MultiSelectFilter :label="t('orders.filters.city')" :options="options.cities" searchable :model-value="spec.cities" @update:model-value="v => update({ cities: v })" />
            <MultiSelectFilter :label="t('orders.filters.coupon')" :options="options.coupons" searchable single :model-value="spec.coupon ? [spec.coupon] : []" @update:model-value="v => update({ coupon: v[0] })" />
          </div>

          <div v-if="chips.length" class="flex flex-wrap items-center gap-2">
            <Badge v-for="chip in chips" :key="chip.key" variant="secondary" class="h-6 gap-1 pe-1">
              {{ chip.text }}
              <button type="button" class="rounded-sm p-0.5 hover:bg-muted" :aria-label="t('filters.remove', { name: chip.text })" @click="chip.clear()">
                <X class="size-3" aria-hidden="true" />
              </button>
            </Badge>
            <Button variant="ghost" size="xs" @click="clearAll">
              {{ t('filters.clearAll') }}
            </Button>
          </div>
        </CardContent>

        <DataTable
          :table="table"
          :loading="list.pending.value || !lookups"
          :error="list.error.value"
          :page="spec.page"
          :page-size="spec.pageSize"
          :numeric="['itemCount', 'total', 'grossProfit']"
          :label="t('pages.orders.title')"
          interactive
          class="px-4"
          @retry="list.refresh"
          @row-click="openOrder"
        >
          <template #empty>
            <EmptyState :title="t('orders.empty.title')" :body="t('orders.empty.body')">
              <Button v-if="chips.length" variant="outline" size="sm" @click="clearAll">
                {{ t('filters.clearAll') }}
              </Button>
            </EmptyState>
          </template>
        </DataTable>
      </Card>
    </template>

    <OrderDetailSheet :order-id="orderId" @close="setPageParam('order', undefined)" />
  </div>
</template>
