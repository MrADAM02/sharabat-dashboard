<script setup lang="ts">
// Stacked bars over time, one dataset per series key (e.g. revenue per channel). Colours follow the
// key's position in `colorKeys`, so a channel keeps its colour everywhere. Loaded lazily.
import { BarController, BarElement, CategoryScale, Chart, type ChartData, type ChartOptions, Legend, LinearScale, Tooltip } from 'chart.js'
import { Bar } from 'vue-chartjs'
import { useChartTheme } from '~/lib/chart-theme'
import type { SeriesPoint } from '#shared/types/dto/analytics'
import type { Granularity } from '#shared/types/enums'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

const props = defineProps<{
  series: { key: string, label: string, points: SeriesPoint[] }[]
  colorKeys: readonly string[]
  granularity: Granularity
  format: (value: number) => string
  axisFormat?: (value: number) => string
  summary: string
}>()

const { t } = useI18n()
const { palette, base, axes } = useChartTheme()
const { dateWith } = useFormat()

const buckets = computed(() => props.series[0]?.points.map(p => p.bucket) ?? [])
const tick = (bucket: string) =>
  props.granularity === 'month' ? dateWith(bucket, { month: 'short', year: '2-digit' }) : dateWith(bucket, { day: 'numeric', month: 'short' })
function title(bucket: string) {
  if (props.granularity === 'month') return dateWith(bucket, { month: 'long', year: 'numeric' })
  const day = dateWith(bucket, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return props.granularity === 'week' ? t('charts.weekOf', { date: day }) : day
}
const colorOf = (key: string) => palette.value.series[Math.max(0, props.colorKeys.indexOf(key)) % palette.value.series.length]!

const data = computed<ChartData<'bar'>>(() => ({
  labels: buckets.value.map(tick),
  datasets: props.series.map(s => ({
    label: s.label,
    data: s.points.map(p => p.value),
    backgroundColor: colorOf(s.key),
    borderColor: palette.value.surface,
    borderWidth: { top: 1 },
    stack: 'total',
    maxBarThickness: 28,
  })),
}))

const options = computed<ChartOptions<'bar'>>(() => {
  const b = base.value as ChartOptions<'bar'>
  const a = axes({ yTick: props.axisFormat })
  return {
    ...b,
    // Only heights animate (as in TrendLineChart): bars sliding or widening along time read wrong in RTL.
    animations: { x: { duration: 0 }, width: { duration: 0 } },
    interaction: { mode: 'index', intersect: false },
    scales: { x: { ...a.x, stacked: true }, y: { ...a.y, stacked: true } },
    plugins: {
      ...b.plugins,
      legend: { ...b.plugins?.legend, position: 'bottom', align: 'start' },
      tooltip: {
        ...b.plugins?.tooltip,
        itemSort: (x, y) => y.datasetIndex - x.datasetIndex,
        callbacks: {
          title: items => (items[0] ? title(buckets.value[items[0].dataIndex]!) : ''),
          label: item => `${item.dataset.label}: ${props.format(item.parsed.y ?? 0)}`,
        },
      },
    },
  }
})
</script>

<template>
  <div class="relative h-80">
    <Bar :data="data" :options="options" role="img" :aria-label="summary" />
  </div>
</template>
