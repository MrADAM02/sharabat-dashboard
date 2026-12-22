<script setup lang="ts">
// One KPI: value, change versus the comparison range, previous value and a sparkline.
defineProps<{
  label: string
  /** Formatted value; undefined while loading. */
  value?: string
  changePct?: number | null
  invert?: boolean
  /** Formatted previous value, or null when there is nothing to compare. */
  previous?: string | null
  spark?: number[]
}>()
const { t } = useI18n()
</script>

<template>
  <Card size="sm" class="gap-2">
    <CardContent class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-medium text-muted-foreground">{{ label }}</h2>
        <TrendBadge v-if="value !== undefined" :change-pct="changePct ?? null" :invert="invert" />
      </div>
      <template v-if="value !== undefined">
        <p class="text-2xl font-semibold tracking-tight tabular-nums">{{ value }}</p>
        <div class="flex items-end justify-between gap-3">
          <p class="min-w-0 text-xs text-muted-foreground tabular-nums">
            {{ previous ? t('kpi.previous', { value: previous }) : t('kpi.noComparison') }}
          </p>
          <Sparkline v-if="spark?.length" :values="spark" class="h-8 w-24 shrink-0 text-chart-1" />
        </div>
        <slot />
      </template>
      <template v-else>
        <Skeleton class="h-8 w-32" />
        <div class="flex items-end justify-between gap-3">
          <Skeleton class="h-3 w-24" />
          <Skeleton class="h-8 w-24" />
        </div>
      </template>
    </CardContent>
  </Card>
</template>
