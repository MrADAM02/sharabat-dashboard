<script setup lang="ts">
// One card per segment (customers active in the range). A card toggles the table's segment filter.
import type { CustomerSegmentDto } from '#shared/types/dto/customers'
import type { CustomerSegment } from '#shared/types/enums'
import { CUSTOMER_SEGMENTS, VIP_MIN_LTV_SAR, VIP_MIN_ORDERS } from '#shared/utils/enum-values'

const props = defineProps<{ segments: CustomerSegmentDto[] | undefined, selected: CustomerSegment[] }>()
const emit = defineEmits<{ toggle: [segment: CustomerSegment] }>()
const { t } = useI18n()
const { money, number, percent } = useFormat()

const BAR: Record<CustomerSegment, string> = { new: 'bg-sand', returning: 'bg-sage', vip: 'bg-terracotta' }
const ruleParams = computed(() => ({ orders: number(VIP_MIN_ORDERS), amount: money(VIP_MIN_LTV_SAR, { decimals: 0 }), from: number(2), to: number(VIP_MIN_ORDERS - 1) }))
const cards = computed(() => CUSTOMER_SEGMENTS.map(segment => ({ segment, data: props.segments?.find(s => s.segment === segment) })))
</script>

<template>
  <div class="grid gap-4 md:grid-cols-3">
    <button
      v-for="card in cards"
      :key="card.segment"
      type="button"
      class="rounded-xl border bg-card p-4 text-start shadow-xs transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
      :class="selected.includes(card.segment) ? 'border-primary ring-1 ring-primary' : ''"
      :aria-pressed="selected.includes(card.segment)"
      @click="emit('toggle', card.segment)"
    >
      <span class="sr-only">{{ t('customers.segmentCard.filter', { segment: t(`segments.${card.segment}`) }) }}</span>
      <div class="flex items-center justify-between gap-2">
        <SegmentBadge :segment="card.segment" />
        <span class="text-xs text-muted-foreground">{{ t(`customers.segmentCard.rule.${card.segment}`, ruleParams) }}</span>
      </div>
      <template v-if="card.data">
        <p class="mt-3 text-2xl font-semibold tabular-nums">
          {{ number(card.data.customers) }}
          <span class="text-sm font-normal text-muted-foreground">{{ percent(card.data.share) }}</span>
        </p>
        <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div class="h-full rounded-full" :class="BAR[card.segment]" :style="{ inlineSize: `${card.data.share * 100}%` }" />
        </div>
        <dl class="mt-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
          <div>
            <dt class="text-muted-foreground">{{ t('customers.segmentCard.avgLtv') }}</dt>
            <dd class="text-sm font-medium">{{ money(card.data.avgLtv, { decimals: 0 }) }}</dd>
          </div>
          <div>
            <dt class="text-muted-foreground">{{ t('customers.segmentCard.revenue') }}</dt>
            <dd class="text-sm font-medium">{{ money(card.data.revenue, { decimals: 0 }) }}</dd>
          </div>
        </dl>
      </template>
      <div v-else class="mt-3 space-y-2" aria-hidden="true">
        <Skeleton class="h-8 w-24" />
        <Skeleton class="h-1.5 w-full" />
        <Skeleton class="h-8 w-full" />
      </div>
    </button>
  </div>
</template>
