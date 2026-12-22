<script setup lang="ts">
// Doughnut of shares (e.g. revenue by channel). Each slice keeps the colour of its key's position in
// `colorKeys`, so a channel has the same colour whatever the sort order. Loaded lazily.
import { ArcElement, Chart, type ChartData, type ChartOptions, DoughnutController, Tooltip } from 'chart.js'
import { Doughnut } from 'vue-chartjs'
import { useChartTheme } from '~/lib/chart-theme'

Chart.register(DoughnutController, ArcElement, Tooltip)

const props = defineProps<{
  rows: { key: string, label: string, value: number, share: number }[]
  colorKeys: readonly string[]
  format: (value: number) => string
  summary: string
}>()

const { palette, base } = useChartTheme()
const { percent } = useFormat()

const colorOf = (key: string) => palette.value.series[Math.max(0, props.colorKeys.indexOf(key)) % palette.value.series.length]!

const data = computed<ChartData<'doughnut'>>(() => ({
  labels: props.rows.map(r => r.label),
  datasets: [{
    data: props.rows.map(r => r.value),
    backgroundColor: props.rows.map(r => colorOf(r.key)),
    borderColor: palette.value.surface,
    borderWidth: 2,
    hoverOffset: 4,
  }],
}))

const options = computed<ChartOptions<'doughnut'>>(() => {
  const b = base.value as ChartOptions<'doughnut'>
  return {
    ...b,
    cutout: '68%',
    plugins: {
      ...b.plugins,
      legend: { display: false },
      tooltip: {
        ...b.plugins?.tooltip,
        callbacks: {
          label: (item) => {
            const row = props.rows[item.dataIndex]!
            return `${row.label}: ${props.format(row.value)} (${percent(row.share)})`
          },
        },
      },
    },
  }
})
</script>

<template>
  <div class="relative size-44">
    <Doughnut :data="data" :options="options" role="img" :aria-label="summary" />
  </div>
</template>
