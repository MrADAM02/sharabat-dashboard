<script setup lang="ts">
// Choropleth of the 13 regions. Used only as <LazySaudiRegionsMap> on /analytics, so ECharts (core
// build: map + tooltip + visual map + canvas) and the GeoJSON load only there. The GeoJSON is Natural
// Earth admin-1 (public domain), simplified to ~16 KB; features are matched by LookupsDto mapName.
import { MapChart, type MapSeriesOption } from 'echarts/charts'
import { TooltipComponent, type TooltipComponentOption, VisualMapComponent, type VisualMapComponentOption } from 'echarts/components'
import { type ComposeOption, type ECharts, init, registerMap, use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { CHART_FONT, useChartTheme } from '~/lib/chart-theme'

use([MapChart, TooltipComponent, VisualMapComponent, CanvasRenderer])
type Option = ComposeOption<MapSeriesOption | TooltipComponentOption | VisualMapComponentOption>

const props = defineProps<{
  rows: { key: string, mapName: string, label: string, value: number, share: number }[]
  format: (value: number) => string
  summary: string
}>()

const MAP = 'sa-regions'
let geo: Promise<void> | null = null
function loadGeo() {
  geo ??= fetch('/geo/sa-regions.json')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<Parameters<typeof registerMap>[1]>
    })
    .then(json => registerMap(MAP, json))
    .catch((e) => {
      geo = null
      throw e
    })
  return geo
}

const { t } = useI18n()
const { palette, rtl, reducedMotion } = useChartTheme()
const { percent } = useFormat()
const el = useTemplateRef<HTMLDivElement>('el')
const failed = ref(false)
let chart: ECharts | null = null

const escape = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)

const option = computed<Option>(() => {
  const p = palette.value
  const byName = new Map(props.rows.map(r => [r.mapName, r]))
  const max = Math.max(0, ...props.rows.map(r => r.value))
  return {
    animation: !reducedMotion.value,
    tooltip: {
      trigger: 'item',
      backgroundColor: p.tooltipBg,
      borderWidth: 0,
      textStyle: { color: p.tooltipText, fontFamily: CHART_FONT },
      formatter: (params) => {
        const row = byName.get((params as { name: string }).name)
        if (!row) return ''
        return `<div dir="${rtl.value ? 'rtl' : 'ltr'}"><b>${escape(row.label)}</b><br>${escape(props.format(row.value))} · ${escape(percent(row.share))}</div>`
      },
    },
    visualMap: {
      type: 'continuous',
      min: 0,
      max: max || 1,
      calculable: false,
      orient: 'horizontal',
      bottom: 0,
      // Inline start: the scale's low end sits where reading starts.
      ...(rtl.value ? { right: 0, inverse: true } : { left: 0 }),
      itemWidth: 10,
      itemHeight: 120,
      text: [props.format(max), props.format(0)],
      textStyle: { color: p.text, fontFamily: CHART_FONT, fontSize: 11 },
      inRange: { color: [...p.sequential] },
    },
    series: [{
      type: 'map',
      map: MAP,
      aspectScale: 0.92, // ≈ cos(24°N), so the country isn't stretched
      roam: false,
      selectedMode: false,
      label: { show: false },
      itemStyle: { borderColor: p.surface, borderWidth: 1, areaColor: p.sequential[0] },
      emphasis: { label: { show: false }, itemStyle: { areaColor: p.series[3] } }, // mustard
      data: props.rows.map(r => ({ name: r.mapName, value: r.value })),
    }],
  }
})

onMounted(async () => {
  try {
    await loadGeo()
  }
  catch {
    failed.value = true
    return
  }
  if (!el.value) return
  chart = init(el.value, undefined, { renderer: 'canvas' })
  chart.setOption(option.value)
})
watch(option, value => chart?.setOption(value, { notMerge: true }))
useResizeObserver(el, () => chart?.resize())
onBeforeUnmount(() => {
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="relative">
    <p v-if="failed" role="alert" class="py-14 text-center text-sm text-muted-foreground">
      {{ t('analytics.map.failed') }}
    </p>
    <div v-show="!failed" ref="el" class="h-80 w-full" role="img" :aria-label="summary" />
  </div>
</template>
