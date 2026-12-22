<script setup lang="ts">
// Order detail drawer, opened from the inline-end side and synced to ?order=<id> by the page.
import { MapPin, Phone, Truck } from '@lucide/vue'
import { ordersApi } from '~/services/api/orders'

const props = defineProps<{ orderId: string | undefined }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { money, dateTime, number } = useFormat()
const { label, text } = useLookups()

const open = computed({
  get: () => !!props.orderId,
  set: (value) => { if (!value) emit('close') },
})

const { data, error, pending, refresh } = useApiQuery(
  signal => ordersApi.get(props.orderId!, signal),
  { watch: [() => props.orderId], enabled: () => !!props.orderId },
)
/** Only show data for the order that is asked for (not the previous one while loading). */
const order = computed(() => (data.value && data.value.id === props.orderId ? data.value : undefined))
const hasFinance = computed(() => order.value?.grossProfit !== undefined)
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent side="end" class="gap-0 overflow-y-auto data-[side=end]:w-full data-[side=end]:sm:max-w-lg">
      <SheetHeader class="border-b">
        <SheetTitle class="flex items-center gap-3">
          <span class="tabular-nums">{{ order?.number ?? (orderId ? `SH-${orderId}` : '') }}</span>
          <OrderStatusBadge v-if="order" :status="order.status" />
        </SheetTitle>
        <SheetDescription>
          <template v-if="order">
            {{ dateTime(order.createdAt) }} · {{ label('channels', order.channel) }} · {{ label('paymentMethods', order.paymentMethod) }}
          </template>
          <template v-else>
            {{ t('orders.detail.loading') }}
          </template>
        </SheetDescription>
      </SheetHeader>

      <ErrorState v-if="error" :error="error" compact @retry="refresh" />

      <div v-else-if="!order || pending" class="space-y-4 p-4" aria-hidden="true">
        <Skeleton class="h-20 w-full" />
        <Skeleton class="h-32 w-full" />
        <Skeleton class="h-24 w-full" />
      </div>

      <div v-else class="space-y-6 p-4">
        <!-- Customer -->
        <section :aria-label="t('orders.detail.customer')" class="space-y-2">
          <h3 class="text-sm font-medium text-muted-foreground">
            {{ t('orders.detail.customer') }}
          </h3>
          <p class="font-medium">
            {{ order.customerName }}
          </p>
          <p class="flex items-center gap-2 text-sm">
            <Phone class="size-4 text-muted-foreground" aria-hidden="true" />
            <span dir="ltr" class="tabular-nums">{{ order.customerPhone }}</span>
          </p>
          <p class="flex items-start gap-2 text-sm">
            <MapPin class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>
              {{ order.shippingAddress.line1 }}<br>
              {{ order.shippingAddress.district }}، {{ label('cities', order.shippingAddress.city) }}
            </span>
          </p>
        </section>

        <!-- Items -->
        <section class="space-y-2">
          <h3 class="text-sm font-medium text-muted-foreground">
            {{ t('orders.detail.items', { count: order.itemCount }) }}
          </h3>
          <ul class="divide-y rounded-lg border">
            <li v-for="item in order.items" :key="item.skuId" class="flex items-center gap-3 p-3">
              <span class="size-8 shrink-0 rounded-md border" :style="{ backgroundColor: item.colorHex }" aria-hidden="true" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium">
                  {{ text(item.productName) }}
                </p>
                <p class="text-xs text-muted-foreground">
                  {{ label('packTypes', item.packType) }} · {{ label('sizes', item.size) }} · <span dir="ltr" class="whitespace-nowrap">{{ item.skuCode }}</span>
                </p>
              </div>
              <div class="text-end text-sm tabular-nums">
                <p>{{ money(item.lineTotal) }}</p>
                <p class="text-xs text-muted-foreground">
                  {{ number(item.quantity) }} × {{ money(item.unitPrice) }}
                </p>
              </div>
            </li>
          </ul>
        </section>

        <!-- Totals -->
        <section class="space-y-1.5 rounded-lg bg-muted/50 p-3 text-sm tabular-nums">
          <div class="flex justify-between">
            <span>{{ t('orders.detail.subtotal') }}</span><span>{{ money(order.subtotal) }}</span>
          </div>
          <div v-if="order.discount" class="flex justify-between">
            <span>{{ t('orders.detail.discount') }} <span v-if="order.couponCode" dir="ltr" class="text-xs text-muted-foreground">({{ order.couponCode }})</span></span>
            <span>−{{ money(order.discount) }}</span>
          </div>
          <div class="flex justify-between">
            <span>{{ t('orders.detail.shipping') }}</span>
            <span>{{ order.shipping ? money(order.shipping) : t('orders.detail.freeShipping') }}</span>
          </div>
          <div class="flex justify-between border-t pt-1.5 font-semibold">
            <span>{{ t('orders.detail.total') }}</span><span>{{ money(order.total) }}</span>
          </div>
          <div class="flex justify-between text-xs text-muted-foreground">
            <span>{{ t('orders.detail.vatIncluded') }}</span><span>{{ money(order.vat) }}</span>
          </div>
          <template v-if="hasFinance">
            <div class="flex justify-between border-t pt-1.5 text-xs">
              <span>{{ t('orders.detail.cost') }}</span><span>{{ money(order.costTotal!) }}</span>
            </div>
            <div class="flex justify-between text-xs font-medium">
              <span>{{ t('orders.detail.grossProfit') }}</span><span>{{ money(order.grossProfit!) }}</span>
            </div>
          </template>
        </section>

        <!-- Shipment + timeline -->
        <section class="space-y-3">
          <h3 class="text-sm font-medium text-muted-foreground">
            {{ t('orders.detail.timeline') }}
          </h3>
          <p v-if="order.carrier" class="flex items-center gap-2 text-sm">
            <Truck class="size-4 text-muted-foreground" aria-hidden="true" />
            {{ order.carrier }} · <span dir="ltr" class="tabular-nums">{{ order.trackingNumber }}</span>
          </p>
          <ol class="relative space-y-4 border-s ps-5">
            <li v-for="event in order.timeline" :key="event.status" class="relative">
              <span class="absolute -start-[1.6rem] top-1 size-2.5 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
              <p class="text-sm font-medium">
                {{ label('statuses', event.status) }}
              </p>
              <p class="text-xs text-muted-foreground tabular-nums">
                {{ dateTime(event.at) }}<template v-if="event.note">
                  · {{ text(event.note) }}
                </template>
              </p>
            </li>
          </ol>
        </section>
      </div>
    </SheetContent>
  </Sheet>
</template>
