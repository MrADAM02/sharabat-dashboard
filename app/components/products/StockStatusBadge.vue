<script setup lang="ts">
// Stock status = coloured dot (fills only) + foreground text, like OrderStatusBadge.
import type { StockStatus } from '#shared/types/enums'

defineProps<{ status: StockStatus }>()

const DOT: Record<StockStatus, string> = { ok: 'bg-success', low: 'bg-mustard', out: 'bg-destructive' }
</script>

<template>
  <Badge variant="outline" class="gap-1.5 font-normal whitespace-nowrap">
    <span class="size-2 rounded-full" :class="DOT[status]" aria-hidden="true" />
    {{ $t(`stockStatus.${status}`) }}
  </Badge>
</template>
