<script setup lang="ts">
// Product drawer (?product=<id>): summary, sales over the global range and the SKU list.
import { productsApi } from '~/services/api/products'

const props = defineProps<{ productId: string | undefined }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { money, number, percent, dateRange } = useFormat()
const { label, text } = useLookups()
const { spec } = useFilterSpec()

const open = computed({
  get: () => !!props.productId,
  set: (value) => { if (!value) emit('close') },
})

/** Only the parts of the spec the detail uses, so paging the table doesn't refetch it. */
const detailKey = computed(() => JSON.stringify([props.productId, spec.value.from, spec.value.to, spec.value.channels, spec.value.regions, spec.value.packTypes]))
const { data, error, pending, refresh } = useApiQuery(
  signal => productsApi.get(props.productId!, spec.value, signal),
  { watch: [detailKey], enabled: () => !!props.productId },
)
const product = computed(() => (data.value && data.value.id === props.productId ? data.value : undefined))
const hasFinance = computed(() => product.value?.grossMarginPct !== undefined)
const sales = computed(() => product.value?.salesSeries.map(p => p.value) ?? [])
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent side="end" class="gap-0 overflow-y-auto data-[side=end]:w-full data-[side=end]:sm:max-w-lg">
      <SheetHeader class="border-b">
        <SheetTitle class="flex items-center gap-3">
          <span v-if="product" class="size-6 shrink-0 rounded-md border" :style="{ backgroundColor: product.colorHex }" aria-hidden="true" />
          <span>{{ product ? text(product.name) : t('products.detail.loading') }}</span>
          <StockStatusBadge v-if="product" :status="product.stockStatus" />
        </SheetTitle>
        <SheetDescription>
          <template v-if="product">
            {{ text(product.colorway) }} · {{ label('collections', product.collection) }}
          </template>
          <template v-else>
            {{ t('products.detail.loading') }}
          </template>
        </SheetDescription>
      </SheetHeader>

      <ErrorState v-if="error" :error="error" compact @retry="refresh" />

      <div v-else-if="!product || pending" class="space-y-4 p-4" aria-hidden="true">
        <Skeleton class="h-16 w-full" />
        <Skeleton class="h-28 w-full" />
        <Skeleton class="h-40 w-full" />
      </div>

      <div v-else class="space-y-6 p-4">
        <p class="text-sm text-muted-foreground">
          {{ text(product.description) }}
        </p>

        <dl class="grid grid-cols-2 gap-3 text-sm tabular-nums">
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ t('products.columns.unitsSold') }}</dt>
            <dd class="text-lg font-semibold">{{ number(product.unitsSold) }}</dd>
          </div>
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ t('products.columns.revenue') }}</dt>
            <dd class="text-lg font-semibold">{{ money(product.revenue, { decimals: 0 }) }}</dd>
          </div>
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ t('products.columns.onHand') }}</dt>
            <dd class="text-lg font-semibold">{{ number(product.totalOnHand) }}</dd>
          </div>
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ hasFinance ? t('products.columns.margin') : t('products.columns.priceFrom') }}</dt>
            <dd class="text-lg font-semibold">{{ hasFinance ? percent(product.grossMarginPct! / 100) : money(product.priceFrom) }}</dd>
          </div>
        </dl>

        <section class="space-y-2">
          <h3 class="text-sm font-medium text-muted-foreground">
            {{ t('products.detail.sales') }} <span class="tabular-nums">({{ dateRange(spec.from, spec.to) }})</span>
          </h3>
          <Sparkline v-if="sales.some(v => v > 0)" :values="sales" class="h-16 w-full text-chart-1" />
          <p v-else class="text-sm text-muted-foreground">{{ t('products.detail.noSales') }}</p>
        </section>

        <section class="space-y-2">
          <h3 class="text-sm font-medium text-muted-foreground">
            {{ t('products.detail.skus', { count: product.skus.length }) }}
          </h3>
          <div class="overflow-x-auto rounded-lg border">
            <Table class="tabular-nums">
              <TableHeader>
                <TableRow>
                  <TableHead>{{ t('inventory.columns.sku') }}</TableHead>
                  <TableHead>{{ t('products.detail.variant') }}</TableHead>
                  <TableHead class="text-end">{{ t('products.detail.price') }}</TableHead>
                  <TableHead v-if="hasFinance" class="text-end">{{ t('products.detail.cost') }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="sku in product.skus" :key="sku.id">
                  <TableCell><span dir="ltr" class="whitespace-nowrap">{{ sku.code }}</span></TableCell>
                  <TableCell>{{ label('sizes', sku.size) }} · {{ label('packTypes', sku.packType) }}</TableCell>
                  <TableCell class="text-end">{{ money(sku.price) }}</TableCell>
                  <TableCell v-if="hasFinance" class="text-end">{{ sku.cost === undefined ? '' : money(sku.cost) }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </section>
      </div>
    </SheetContent>
  </Sheet>
</template>
