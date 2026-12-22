<script setup lang="ts">
// Inventory tab: stock per SKU × warehouse, with an alert summary and a "below reorder level" filter
// (= low + out). Stock is a snapshot, so the date range doesn't apply; collections still do.
import { createColumnHelper } from '@tanstack/vue-table'
import { CircleAlert, PackageX } from '@lucide/vue'
import type { InventoryRowDto } from '#shared/types/dto/products'
import type { FilterSpec } from '#shared/types/filter-spec'
import { DEFAULT_INVENTORY_SORT } from '#shared/utils/default-sort'
import { PACK_TYPES } from '#shared/utils/enum-values'
import StockStatusBadge from '~/components/products/StockStatusBadge.vue'
import { inventoryApi } from '~/services/api/products'

const emit = defineEmits<{ open: [productId: string] }>()
const { t } = useI18n()
const { data: lookups, label, text } = useLookups()
const { spec, update } = useFilterSpec()
const { money, number } = useFormat()

const ready = () => !!lookups.value
const list = useApiQuery(signal => inventoryApi.list(spec.value, signal), { watch: [spec, lookups], enabled: ready })
const alerts = useApiQuery(signal => inventoryApi.alerts(signal), { watch: [lookups], enabled: ready })

const warehouseName = (id: string) => {
  const w = lookups.value?.warehouses.find(x => x.id === id)
  return w ? text(w.name) : id
}

const hasFinance = computed(() => list.data.value?.items.some(r => r.inventoryValue !== undefined) ?? false)
const col = createColumnHelper<ServerTableFeatures, InventoryRowDto>()
const columns = computed<ServerColumn<InventoryRowDto>[]>(() => [
  col.accessor('skuCode', {
    header: () => t('inventory.columns.sku'),
    cell: info => h('span', { dir: 'ltr', class: 'whitespace-nowrap font-medium' }, info.getValue()),
  }),
  col.accessor('productName', {
    header: () => t('inventory.columns.product'),
    cell: info => h('div', { class: 'min-w-40' }, [
      h('p', { class: 'font-medium' }, text(info.getValue())),
      h('p', { class: 'text-xs text-muted-foreground' }, `${label('sizes', info.row.original.size)} · ${label('packTypes', info.row.original.packType)}`),
    ]),
  }),
  col.accessor('warehouseId', { id: 'warehouse', header: () => t('inventory.columns.warehouse'), cell: info => warehouseName(info.getValue()) }),
  col.accessor('onHand', { header: () => t('inventory.columns.onHand'), cell: info => number(info.getValue()) }),
  col.accessor('reserved', { header: () => t('inventory.columns.reserved'), cell: info => number(info.getValue()) }),
  col.accessor('available', { header: () => t('inventory.columns.available'), cell: info => number(info.getValue()) }),
  col.accessor('reorderLevel', { header: () => t('inventory.columns.reorderLevel'), cell: info => number(info.getValue()) }),
  col.accessor('daysOfCover', {
    header: () => t('inventory.columns.daysOfCover'),
    // null = no sales in the velocity window, so cover can't be estimated.
    cell: info => (info.getValue() === null ? '—' : number(info.getValue()!)),
  }),
  col.accessor('status', { header: () => t('inventory.columns.status'), cell: info => h(StockStatusBadge, { status: info.getValue() }) }),
  ...(hasFinance.value
    ? [col.accessor('inventoryValue', {
        header: () => t('inventory.columns.value'),
        enableSorting: false,
        cell: info => (info.getValue() === undefined ? '' : money(info.getValue()!, { decimals: 0 })),
      })]
    : []),
])

const table = useServerTable({
  columns,
  result: list.data,
  spec,
  update,
  getRowId: row => `${row.skuId}@${row.warehouseId}`,
  defaultSort: DEFAULT_INVENTORY_SORT,
})

// ---- filters
const belowReorder = computed(() => spec.value.stockStatuses.length === 2 && !spec.value.stockStatuses.includes('ok'))
const toggleBelowReorder = () => update({ stockStatuses: belowReorder.value ? [] : ['low', 'out'] })
const options = computed(() => ({
  warehouses: (lookups.value?.warehouses ?? []).map(w => ({ value: w.id, label: text(w.name) })),
  packTypes: PACK_TYPES.map(p => ({ value: p, label: label('packTypes', p) })),
}))
const filtered = computed(() => !!(spec.value.q || spec.value.warehouses.length || spec.value.packTypes.length || spec.value.stockStatuses.length))
const clear = () => update({ q: undefined, warehouses: [], packTypes: [], stockStatuses: [] })

// ---- alerts summary
const alertCounts = computed(() => {
  const rows = alerts.data.value ?? []
  return { out: rows.filter(r => r.status === 'out').length, low: rows.filter(r => r.status === 'low').length }
})
const urgent = computed(() => (alerts.data.value ?? []).slice(0, 5))
</script>

<template>
  <div class="space-y-4">
    <!-- Alert summary -->
    <Card>
      <CardHeader>
        <CardTitle>{{ t('inventory.alerts.title') }}</CardTitle>
        <CardDescription>{{ t('inventory.alerts.description') }}</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" :aria-pressed="belowReorder" @click="toggleBelowReorder">
            {{ belowReorder ? t('inventory.alerts.showAll') : t('inventory.alerts.showBelow') }}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent :aria-busy="alerts.pending.value">
        <ErrorState v-if="alerts.error.value" compact :error="alerts.error.value" @retry="alerts.refresh" />
        <div v-else-if="!alerts.data.value" class="grid gap-4 md:grid-cols-3" aria-hidden="true">
          <Skeleton class="h-20" />
          <Skeleton class="h-20" />
          <Skeleton class="h-20" />
        </div>
        <div v-else class="grid gap-4 md:grid-cols-3">
          <div class="flex items-center gap-3 rounded-lg border p-3">
            <PackageX class="size-6 text-destructive" aria-hidden="true" />
            <div>
              <p class="text-2xl font-semibold tabular-nums">{{ number(alertCounts.out) }}</p>
              <p class="text-sm text-muted-foreground">{{ t('inventory.alerts.out') }}</p>
            </div>
          </div>
          <div class="flex items-center gap-3 rounded-lg border p-3">
            <CircleAlert class="size-6 text-mustard" aria-hidden="true" />
            <div>
              <p class="text-2xl font-semibold tabular-nums">{{ number(alertCounts.low) }}</p>
              <p class="text-sm text-muted-foreground">{{ t('inventory.alerts.low') }}</p>
            </div>
          </div>
          <div class="rounded-lg border p-3">
            <p class="mb-2 text-sm font-medium">{{ t('inventory.alerts.mostUrgent') }}</p>
            <p v-if="!urgent.length" class="text-sm text-muted-foreground">{{ t('inventory.alerts.none') }}</p>
            <ul v-else class="space-y-1.5 text-sm">
              <li v-for="row in urgent" :key="`${row.skuId}@${row.warehouseId}`">
                <button type="button" class="flex w-full items-center justify-between gap-2 rounded-sm text-start hover:underline focus-visible:outline-2 focus-visible:outline-ring" @click="emit('open', row.productId)">
                  <span class="truncate">{{ text(row.productName) }} · {{ label('sizes', row.size) }} · {{ warehouseName(row.warehouseId) }}</span>
                  <StockStatusBadge :status="row.status" />
                </button>
              </li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>

    <Card class="gap-4 py-4">
      <CardContent class="flex flex-wrap items-center gap-2 px-4">
        <SearchBox :placeholder="t('inventory.searchPlaceholder')" />
        <MultiSelectFilter :label="t('inventory.filters.warehouse')" :options="options.warehouses" :model-value="spec.warehouses" @update:model-value="v => update({ warehouses: v })" />
        <MultiSelectFilter :label="t('products.filters.pack')" :options="options.packTypes" :model-value="spec.packTypes" @update:model-value="v => update({ packTypes: v as FilterSpec['packTypes'] })" />
        <Button variant="outline" size="sm" :aria-pressed="belowReorder" :class="belowReorder ? 'border-primary' : 'border-dashed'" @click="toggleBelowReorder">
          {{ t('inventory.filters.belowReorder') }}
        </Button>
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
        :numeric="['onHand', 'reserved', 'available', 'reorderLevel', 'daysOfCover', 'inventoryValue']"
        :label="t('products.tabs.inventory')"
        interactive
        class="px-4"
        @retry="list.refresh"
        @row-click="row => emit('open', row.productId)"
      >
        <template #empty>
          <EmptyState :title="t('inventory.empty.title')" :body="t('inventory.empty.body')">
            <Button v-if="filtered" variant="outline" size="sm" @click="clear">
              {{ t('filters.clearAll') }}
            </Button>
          </EmptyState>
        </template>
      </DataTable>
    </Card>
  </div>
</template>
