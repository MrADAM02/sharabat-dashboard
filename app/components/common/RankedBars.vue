<script setup lang="ts">
// Horizontal bars for a ranked breakdown (top cities, pack mix, …): plain HTML, no chart library.
// Bars grow from the inline start, so they mirror in RTL by themselves. The longest bar is full width.
const props = defineProps<{
  rows: { key: string, label: string, value: number, share: number }[]
  format: (value: number) => string
  /** Bar fill class; defaults to the first chart colour. */
  barClass?: string
}>()
const { percent } = useFormat()

const max = computed(() => Math.max(0, ...props.rows.map(r => r.value)))
const width = (value: number) => `${max.value > 0 ? Math.max(1, (value / max.value) * 100) : 0}%`
</script>

<template>
  <ul class="space-y-3">
    <li v-for="row in rows" :key="row.key" class="space-y-1">
      <div class="flex items-baseline justify-between gap-3 text-sm">
        <span class="truncate">{{ row.label }}</span>
        <span class="shrink-0 tabular-nums">
          {{ format(row.value) }}
          <span class="ms-1 text-xs text-muted-foreground">{{ percent(row.share) }}</span>
        </span>
      </div>
      <div class="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div class="h-full rounded-full" :class="barClass ?? 'bg-chart-1'" :style="{ inlineSize: width(row.value) }" />
      </div>
    </li>
  </ul>
</template>
