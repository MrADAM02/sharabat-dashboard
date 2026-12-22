<script setup lang="ts">
// Retention heatmap: one row per first-order month, one column per month since (no chart library).
// Cell colour = terracotta mixed into the card colour; month 0 is always 100 %, so the scale uses the
// highest later value. Text is always the foreground colour (contrast checked at the darkest cell).
import type { CohortRowDto } from '#shared/types/dto/customers'

const props = defineProps<{ rows: CohortRowDto[] }>()
const { t } = useI18n()
const { dateWith, number, percent } = useFormat()

const months = computed(() => Math.max(0, ...props.rows.map(r => r.retention.length)))
const scaleMax = computed(() => Math.max(0.0001, ...props.rows.flatMap(r => r.retention.slice(1))))

/** At most 70 % terracotta: navy text stays ≥ 4.5:1 in light mode, cream text in dark mode. */
function cell(value: number, m: number) {
  const intensity = m === 0 ? 1 : Math.min(1, value / scaleMax.value)
  const mix = Math.round(6 + intensity * 64)
  return { backgroundColor: `color-mix(in srgb, var(--color-terracotta) ${mix}%, var(--card))` }
}
const cohortLabel = (cohort: string) => dateWith(`${cohort}-01`, { month: 'short', year: 'numeric' })
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full border-separate border-spacing-0.5 text-xs tabular-nums" :aria-label="t('customers.cohorts.title')">
      <thead>
        <tr>
          <th scope="col" class="px-2 py-1 text-start font-medium text-muted-foreground">{{ t('customers.cohorts.cohort') }}</th>
          <th scope="col" class="px-2 py-1 text-end font-medium text-muted-foreground">{{ t('customers.cohorts.size') }}</th>
          <th v-for="m in months" :key="m" scope="col" class="min-w-11 px-1 py-1 text-center font-medium text-muted-foreground">
            {{ t('customers.cohorts.month', { n: number(m - 1) }) }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.cohort">
          <th scope="row" class="whitespace-nowrap px-2 py-1 text-start font-medium">{{ cohortLabel(row.cohort) }}</th>
          <td class="px-2 py-1 text-end text-muted-foreground">{{ number(row.size) }}</td>
          <td
            v-for="m in months"
            :key="m"
            class="rounded-sm px-1 py-1.5 text-center"
            :style="m - 1 < row.retention.length ? cell(row.retention[m - 1]!, m - 1) : undefined"
          >
            {{ m - 1 < row.retention.length ? percent(row.retention[m - 1]!, { digits: 0 }) : '' }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
