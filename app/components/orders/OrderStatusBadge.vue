<script setup lang="ts">
// Status = coloured dot (fill colours only) + text in the foreground colour, so contrast never
// depends on mustard/sand/sage text.
import type { OrderStatus } from '#shared/types/enums'

const props = defineProps<{ status: OrderStatus }>()
const { label } = useLookups()

const DOT: Record<OrderStatus, string> = {
  pending: 'bg-mustard',
  paid: 'bg-chart-2',
  shipped: 'bg-terracotta',
  delivered: 'bg-success',
  returned: 'bg-destructive',
}
const dot = computed(() => DOT[props.status])
</script>

<template>
  <Badge variant="outline" class="gap-1.5 font-normal">
    <span class="size-2 rounded-full" :class="dot" aria-hidden="true" />
    {{ label('statuses', status) }}
  </Badge>
</template>
