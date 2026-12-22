<script setup lang="ts">
import type { OrderStatusCountsDto } from '#shared/types/dto/orders'
import type { OrderStatus } from '#shared/types/enums'
import { ORDER_STATUSES } from '#shared/utils/enum-values'

const props = defineProps<{ modelValue: OrderStatus | 'all', counts: OrderStatusCountsDto | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [value: OrderStatus | 'all'] }>()
const { t } = useI18n()
const { label } = useLookups()
const { number } = useFormat()

const total = computed(() => (props.counts ? Object.values(props.counts).reduce((s, v) => s + v, 0) : undefined))
const tabs = computed(() => [
  { value: 'all' as const, text: t('orders.allStatuses'), count: total.value },
  ...ORDER_STATUSES.map(s => ({ value: s, text: label('statuses', s), count: props.counts?.[s] })),
])
</script>

<template>
  <Tabs :model-value="modelValue" @update:model-value="v => emit('update:modelValue', v as OrderStatus | 'all')">
    <div class="-mx-1 overflow-x-auto px-1 pb-1">
      <TabsList :aria-label="t('orders.statusTabs')">
        <TabsTrigger v-for="tab in tabs" :key="tab.value" :value="tab.value" class="gap-1.5">
          {{ tab.text }}
          <span class="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground min-w-6">
            <template v-if="tab.count !== undefined">{{ number(tab.count) }}</template>
            <span v-else class="inline-block w-3">&nbsp;</span>
          </span>
        </TabsTrigger>
      </TabsList>
    </div>
  </Tabs>
</template>
