<script setup lang="ts">
// Recent events (orders placed, shipments, stock alerts) in the realtime event shapes. Static from
// /api/activity until the live transport arrives (M6).
import { PackageX, ShoppingBag, TriangleAlert, Truck } from '@lucide/vue'
import type { ActivityItemDto } from '#shared/types/realtime'

defineProps<{ items: ActivityItemDto[] }>()
const { t } = useI18n()
const { data: lookups, label, text } = useLookups()
const { money, number, relative, dateTime } = useFormat()
// Relative times refresh every minute.
const now = ref(Date.now())
useIntervalFn(() => (now.value = Date.now()), 60_000)

const warehouse = (id: string) => {
  const w = lookups.value?.warehouses.find(x => x.id === id)
  return w ? text(w.name) : id
}

function message(e: ActivityItemDto): string {
  switch (e.type) {
    case 'order.created':
      return t('activity.orderCreated', { number: e.data.number, city: label('cities', e.data.city), total: money(e.data.total) })
    case 'order.shipped':
      return t('activity.orderShipped', { number: e.data.number, city: label('cities', e.data.city), carrier: e.data.carrier })
    case 'stock.low':
      return t(e.data.status === 'out' ? 'activity.stockOut' : 'activity.stockLow', {
        product: text(e.data.productName),
        variant: `${label('sizes', e.data.size)} · ${label('packTypes', e.data.packType)}`,
        warehouse: warehouse(e.data.warehouseId),
        count: number(Math.max(0, e.data.available)),
      })
  }
}

const tone = (e: ActivityItemDto) =>
  e.type === 'order.created' ? 'bg-chart-1/15 text-chart-1'
  : e.type === 'order.shipped' ? 'bg-chart-3/20 text-success-text'
  : e.data.status === 'out' ? 'bg-destructive/10 text-destructive' : 'bg-chart-4/20 text-foreground'
</script>

<template>
  <ol class="space-y-1">
    <li v-for="e in items" :key="e.id" class="flex items-start gap-3 rounded-md px-1 py-2">
      <span class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full" :class="tone(e)" aria-hidden="true">
        <ShoppingBag v-if="e.type === 'order.created'" class="size-3.5" />
        <Truck v-else-if="e.type === 'order.shipped'" class="size-3.5" />
        <PackageX v-else-if="e.data.status === 'out'" class="size-3.5" />
        <TriangleAlert v-else class="size-3.5" />
      </span>
      <div class="min-w-0 flex-1 space-y-0.5">
        <p class="text-sm leading-snug">{{ message(e) }}</p>
        <time class="text-xs text-muted-foreground" :datetime="e.at" :title="dateTime(e.at)">{{ relative(e.at, now) }}</time>
      </div>
    </li>
  </ol>
</template>
