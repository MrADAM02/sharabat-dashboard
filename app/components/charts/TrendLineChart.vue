<script setup lang="ts">
// Line chart of a time series with an optional dashed comparison series. Loaded lazily
// (<LazyTrendLineChart>) so Chart.js stays out of the entry bundle.
import { CategoryScale, Chart, type ChartData, type ChartOptions, Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip, type TooltipItem } from 'chart.js'
import { Line } from 'vue-chartjs'
import { useChartTheme } from '~/lib/chart-theme'
import type { SeriesPoint } from '#shared/types/dto/analytics'
import type { Granularity } from '#shared/types/enums'

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend)

const props = defineProps<{
  points: SeriesPoint[]
  previous?: SeriesPoint[]
  granularity: Granularity
  currentLabel: string
  previousLabel?: string
  /** Full value for tooltips. */
  format: (value: number) => string
  /** Short value for the y axis. */
  axisFormat?: (value: number) => string
  /** Accessible summary of the chart. */
  summary: string
}>()

const { t } = useI18n()
const { palette, base, axes } = useChartTheme()
const { dateWith } = useFormat()

function tick(bucket: string) {
  return props.granularity === 'month' ? dateWith(bucket, { month: 'short', year: '2-digit' }) : dateWith(bucket, { day: 'numeric', month: 'short' })
}

function title(bucket: string) {
  if (props.granularity === 'month') return dateWith(bucket, { month: 'long', year: 'numeric' })
  const day = dateWith(bucket, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return props.granularity === 'week' ? t('charts.weekOf', { date: day }) : day
}

const data = computed<ChartData<'line'>>(() => {
  const p = palette.value
  return {
    labels: props.points.map(pt => tick(pt.bucket)),
    datasets: [
      {
        label: props.currentLabel,
        data: props.points.map(pt => pt.value),
        borderColor: p.series[0],
        backgroundColor: p.area,
        pointBackgroundColor: p.series[0],
        fill: 'origin',
        tension: 0.3,
        borderWidth: 2,
        pointRadius: props.points.length === 1 ? 3 : 0,
        pointHoverRadius: 4,
      },
      ...(props.previous
        ? [{
            label: props.previousLabel ?? '',
            data: props.previous.map(pt => pt.value),
            borderColor: p.series[1],
            pointBackgroundColor: p.series[1],
            borderDash: [4, 4],
            borderWidth: 1.5,
            fill: false,
            tension: 0.3,
            pointRadius: 0,
            pointHoverRadius: 3,
          }]
        : []),
    ],
  }
})

const options = computed<ChartOptions<'line'>>(() => {
  const b = base.value as ChartOptions<'line'>
  return {
    ...b,
    // Only values animate: points sliding in from the left would run against time in RTL.
    animations: { x: { duration: 0 } },
    interaction: { mode: 'index', intersect: false },
    scales: axes({ yTick: props.axisFormat }),
    plugins: {
      ...b.plugins,
      legend: { ...b.plugins?.legend, display: !!props.previous, position: 'bottom', align: 'start' },
      tooltip: {
        ...b.plugins?.tooltip,
        callbacks: {
          title: items => (items[0] ? title(props.points[items[0].dataIndex]!.bucket) : ''),
          label: (item: TooltipItem<'line'>) => {
            const value = props.format(item.parsed.y ?? 0)
            if (item.datasetIndex === 0) return `${props.currentLabel}: ${value}`
            const prev = props.previous?.[item.dataIndex]
            return `${props.previousLabel} (${prev ? title(prev.bucket) : ''}): ${value}`
          },
        },
      },
    },
  }
})
</script>

<template>
  <div class="relative h-72">
    <Line :data="data" :options="options" role="img" :aria-label="summary" />
  </div>
</template>
