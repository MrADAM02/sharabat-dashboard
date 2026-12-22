<script setup lang="ts">
// Recent events (orders placed, shipments, stock alerts) in the realtime event shapes: the fetched
// history from /api/activity with live events prepended by the page.
import { PackageX, ShoppingBag, TriangleAlert, Truck } from '@lucide/vue'
import type { ActivityItemDto } from '#shared/types/realtime'

defineProps<{ items: ActivityItemDto[] }>()
const message = useActivityText()
const { relative, dateTime } = useFormat()
// Relative times refresh every 30 seconds (live events start at "now").
const now = ref(Date.now())
useIntervalFn(() => (now.value = Date.now()), 30_000)

const tone = (e: ActivityItemDto) =>
  e.type === 'order.created' ? 'bg-chart-1/15 text-chart-1'
  : e.type === 'order.shipped' ? 'bg-chart-3/20 text-success-text'
  : e.data.status === 'out' ? 'bg-destructive/10 text-destructive' : 'bg-chart-4/20 text-foreground'
</script>

<template>
  <TransitionGroup tag="ol" name="feed" class="space-y-1">
    <li v-for="e in items" :key="e.id" class="flex items-start gap-3 rounded-md px-1 py-2">
      <span class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full" :class="tone(e)" aria-hidden="true">
        <ShoppingBag v-if="e.type === 'order.created'" class="size-3.5" />
        <Truck v-else-if="e.type === 'order.shipped'" class="size-3.5" />
        <PackageX v-else-if="e.data.status === 'out'" class="size-3.5" />
        <TriangleAlert v-else class="size-3.5" />
      </span>
      <div class="min-w-0 flex-1 space-y-0.5">
        <p class="text-sm leading-snug">{{ message(e) }}</p>
        <time class="text-xs text-muted-foreground" :datetime="e.at" :title="dateTime(e.at)">{{ relative(e.at, Math.max(now, Date.parse(e.at))) }}</time>
      </div>
    </li>
  </TransitionGroup>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .feed-enter-active { transition: opacity 400ms ease, transform 400ms ease, background-color 1600ms ease; }
  .feed-enter-from { opacity: 0; transform: translateY(-0.5rem); background-color: color-mix(in srgb, var(--color-terracotta) 18%, transparent); }
  .feed-move { transition: transform 400ms ease; }
}
</style>
