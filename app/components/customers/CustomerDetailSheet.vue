<script setup lang="ts">
// Customer drawer (?customer=<id>): contact, lifetime numbers and the most recent orders.
import { Mail, MapPin, Phone } from '@lucide/vue'
import { customersApi } from '~/services/api/customers'

const props = defineProps<{ customerId: string | undefined }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { money, number, date, dateTime } = useFormat()
const { label } = useLookups()

const open = computed({
  get: () => !!props.customerId,
  set: (value) => { if (!value) emit('close') },
})

const { data, error, pending, refresh } = useApiQuery(
  signal => customersApi.get(props.customerId!, signal),
  { watch: [() => props.customerId], enabled: () => !!props.customerId },
)
const customer = computed(() => (data.value && data.value.id === props.customerId ? data.value : undefined))
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent side="end" class="gap-0 overflow-y-auto data-[side=end]:w-full data-[side=end]:sm:max-w-lg">
      <SheetHeader class="border-b">
        <SheetTitle class="flex items-center gap-3">
          <span>{{ customer?.name ?? t('customers.detail.loading') }}</span>
          <SegmentBadge v-if="customer" :segment="customer.segment" />
        </SheetTitle>
        <SheetDescription>
          <template v-if="customer">
            <span dir="ltr">{{ customer.id }}</span> · {{ t('customers.detail.since', { date: date(customer.firstOrderAt) }) }}
          </template>
          <template v-else>
            {{ t('customers.detail.loading') }}
          </template>
        </SheetDescription>
      </SheetHeader>

      <ErrorState v-if="error" :error="error" compact @retry="refresh" />

      <div v-else-if="!customer || pending" class="space-y-4 p-4" aria-hidden="true">
        <Skeleton class="h-16 w-full" />
        <Skeleton class="h-24 w-full" />
        <Skeleton class="h-48 w-full" />
      </div>

      <div v-else class="space-y-6 p-4">
        <section class="space-y-2 text-sm" :aria-label="t('customers.detail.contact')">
          <p class="flex items-center gap-2">
            <Phone class="size-4 text-muted-foreground" aria-hidden="true" />
            <span dir="ltr" class="tabular-nums">{{ customer.phone }}</span>
          </p>
          <p v-if="customer.email" class="flex items-center gap-2">
            <Mail class="size-4 text-muted-foreground" aria-hidden="true" />
            <span dir="ltr">{{ customer.email }}</span>
          </p>
          <p class="flex items-center gap-2">
            <MapPin class="size-4 text-muted-foreground" aria-hidden="true" />
            {{ label('cities', customer.city) }} · {{ label('regions', customer.regionCode) }}
          </p>
        </section>

        <dl class="grid grid-cols-2 gap-3 text-sm tabular-nums">
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ t('customers.columns.ltv') }}</dt>
            <dd class="text-lg font-semibold">{{ money(customer.ltv, { decimals: 0 }) }}</dd>
          </div>
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ t('customers.columns.orders') }}</dt>
            <dd class="text-lg font-semibold">{{ number(customer.orderCount) }}</dd>
          </div>
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ t('customers.columns.channel') }}</dt>
            <dd class="font-medium">{{ label('channels', customer.preferredChannel) }}</dd>
          </div>
          <div class="rounded-lg border p-3">
            <dt class="text-muted-foreground">{{ t('customers.detail.favourite') }}</dt>
            <dd class="font-medium">{{ label('collections', customer.favouriteCollection) }}</dd>
          </div>
        </dl>

        <section class="space-y-2">
          <h3 class="text-sm font-medium text-muted-foreground">
            {{ t('customers.detail.recentOrders') }}
          </h3>
          <ul class="divide-y rounded-lg border">
            <li v-for="order in customer.recentOrders" :key="order.id">
              <NuxtLink :to="{ path: '/orders', query: { order: order.id } }" class="flex items-center justify-between gap-3 p-3 text-sm hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
                <div class="min-w-0">
                  <p class="font-medium text-link tabular-nums">{{ order.number }}</p>
                  <p class="text-xs text-muted-foreground">{{ dateTime(order.createdAt, 'short') }} · {{ label('channels', order.channel) }}</p>
                </div>
                <div class="flex shrink-0 items-center gap-3">
                  <OrderStatusBadge :status="order.status" />
                  <span class="tabular-nums">{{ money(order.total) }}</span>
                </div>
              </NuxtLink>
            </li>
          </ul>
        </section>
      </div>
    </SheetContent>
  </Sheet>
</template>
