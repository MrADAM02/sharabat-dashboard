<script setup lang="ts">
// Doughnut + legend list for a share breakdown (channels, pack mix, payment mix).
import { useChartTheme } from '~/lib/chart-theme'

const props = defineProps<{
  rows: { key: string, label: string, value: number, share: number }[]
  colorKeys: readonly string[]
  total: number
  totalLabel: string
  format: (value: number) => string
  /** Short format for the centre total. */
  totalFormat: (value: number) => string
  summary: string
}>()

const { percent } = useFormat()
const { palette } = useChartTheme()
const colorOf = (key: string) => palette.value.series[Math.max(0, props.colorKeys.indexOf(key)) % palette.value.series.length]!
</script>

<template>
  <div class="flex flex-col items-center gap-5">
    <div class="relative">
      <LazyShareDoughnut :rows="rows" :color-keys="colorKeys" :format="format" :summary="summary" />
      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span class="text-xs text-muted-foreground">{{ totalLabel }}</span>
        <span class="text-base font-semibold tabular-nums">{{ totalFormat(total) }}</span>
      </div>
    </div>
    <ul class="w-full space-y-2 text-sm">
      <li v-for="r in rows" :key="r.key" class="flex items-center gap-2">
        <span class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: colorOf(r.key) }" aria-hidden="true" />
        <span class="flex-1 truncate">{{ r.label }}</span>
        <span class="tabular-nums text-muted-foreground">{{ percent(r.share) }}</span>
        <span class="w-24 text-end font-medium tabular-nums">{{ format(r.value) }}</span>
      </li>
    </ul>
  </div>
</template>
