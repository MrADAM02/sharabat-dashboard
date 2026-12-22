<script setup lang="ts">
// Products tab: catalogue with swatches, stock status and sales over the global range.
import { createColumnHelper } from '@tanstack/vue-table'
import type { ProductListItemDto } from '#shared/types/dto/products'
import type { FilterSpec } from '#shared/types/filter-spec'
import { DEFAULT_PRODUCT_SORT } from '#shared/utils/default-sort'
import { PACK_TYPES, STOCK_STATUSES } from '#shared/utils/enum-values'
import StockStatusBadge from '~/components/products/StockStatusBadge.vue'
import { productsApi } from '~/services/api/products'

const emit = defineEmits<{ open: [id: string] }>()
const { t } = useI18n()
const { data: lookups, label, text } = useLookups()
const { spec, update } = useFilterSpec()
const { money, number, percent } = useFormat()

const list = useApiQuery(signal => productsApi.list(spec.value, signal), { watch: [spec, lookups], enabled: () => !!lookups.value })

const hasFinance = computed(() => list.data.value?.items.some(p => p.grossMarginPct !== undefined) ?? false)
const col = createColumnHelper<ServerTableFeatures, ProductListItemDto>()
const columns = computed<ServerColumn<ProductListItemDto>[]>(() => [
  col.accessor('name', {
    header: () => t('products.columns.product'),
    cell: info => h('div', { class: 'flex min-w-48 items-center gap-3' }, [
      h('span', { 'class': 'size-8 shrink-0 rounded-md border', 'style': { backgroundColor: info.row.original.colorHex }, 'aria-hidden': 'true' }),
      h('div', { class: 'min-w-0' }, [
        h('p', { class: 'truncate font-medium' }, text(info.getValue())),
        h('p', { class: 'truncate text-xs text-muted-foreground' }, text(info.row.original.colorway)),
      ]),
    ]),
  }),
  col.accessor('collection', { header: () => t('products.columns.collection'), cell: info => label('collections', info.getValue()) }),
  col.accessor('priceFrom', { header: () => t('products.columns.priceFrom'), cell: info => money(info.getValue()) }),
  col.accessor('totalOnHand', { header: () => t('products.columns.onHand'), cell: info => number(info.getValue()) }),
  col.accessor('stockStatus', { header: () => t('products.columns.stock'), cell: info => h(StockStatusBadge, { status: info.getValue() }) }),
  col.accessor('unitsSold', { header: () => t('products.columns.unitsSold'), cell: info => number(info.getValue()) }),
  col.accessor('revenue', { header: () => t('products.columns.revenue'), cell: info => money(info.getValue(), { decimals: 0 }) }),
  ...(hasFinance.value
    ? [col.accessor('grossMarginPct', {
        header: () => t('products.columns.margin'),
        cell: info => (info.getValue() === undefined ? '' : percent(info.getValue()! / 100)),
      })]
    : []),
])

const table = useServerTable({ columns, result: list.data, spec, update, getRowId: row => row.id, defaultSort: DEFAULT_PRODUCT_SORT })

const options = computed(() => ({
  packTypes: PACK_TYPES.map(p => ({ value: p, label: label('packTypes', p) })),
  stock: STOCK_STATUSES.map(s => ({ value: s, label: t(`stockStatus.${s}`) })),
}))
const filtered = computed(() => !!(spec.value.q || spec.value.packTypes.length || spec.value.stockStatuses.length))
const clear = () => update({ q: undefined, packTypes: [], stockStatuses: [] })
</script>

<template>
  <Card class="gap-4 py-4">
    <CardContent class="flex flex-wrap items-center gap-2 px-4">
      <SearchBox :placeholder="t('products.searchPlaceholder')" />
      <MultiSelectFilter :label="t('products.filters.pack')" :options="options.packTypes" :model-value="spec.packTypes" @update:model-value="v => update({ packTypes: v as FilterSpec['packTypes'] })" />
      <MultiSelectFilter :label="t('products.filters.stock')" :options="options.stock" :model-value="spec.stockStatuses" @update:model-value="v => update({ stockStatuses: v as FilterSpec['stockStatuses'] })" />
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
      :numeric="['priceFrom', 'totalOnHand', 'unitsSold', 'revenue', 'grossMarginPct']"
      :label="t('products.tabs.products')"
      interactive
      class="px-4"
      @retry="list.refresh"
      @row-click="row => emit('open', row.id)"
    >
      <template #empty>
        <EmptyState :title="t('products.empty.title')" :body="t('products.empty.body')">
          <Button v-if="filtered" variant="outline" size="sm" @click="clear">
            {{ t('filters.clearAll') }}
          </Button>
        </EmptyState>
      </template>
    </DataTable>
  </Card>
</template>
