<script setup lang="ts">
import type { CustomerSegment } from '#shared/types/enums'

defineProps<{ segment: CustomerSegment }>()

const DOT: Record<CustomerSegment, string> = { new: 'bg-sand', returning: 'bg-sage', vip: 'bg-terracotta' }
</script>

<template>
  <Badge variant="outline" class="gap-1.5 font-normal whitespace-nowrap">
    <span class="size-2 rounded-full" :class="DOT[segment]" aria-hidden="true" />
    {{ $t(`segments.${segment}`) }}
  </Badge>
</template>
