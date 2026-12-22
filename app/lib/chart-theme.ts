// The one place chart colours and shared chart behaviour live. Values mirror the tokens in
// app/assets/css/main.css (Chart.js draws on a canvas and can't read CSS classes).
// - Series order: terracotta, navy, sage, mustard, sand; navy becomes a light slate in dark mode.
// - RTL: legends and tooltips use RTL text direction and the time axis starts at the inline start.
// - Motion: no animation with prefers-reduced-motion.
// Type-only imports: Chart.js itself loads only with the (lazy) chart components.
import type { ChartOptions, TooltipOptions } from 'chart.js'
import { INTL_LOCALES } from '~/composables/useFormat'

export const CHART_FONT = 'Outfit, "IBM Plex Sans Arabic", system-ui, sans-serif'

export interface ChartPalette {
  series: readonly string[]
  /** Faint fill under the main line. */
  area: string
  text: string
  grid: string
  surface: string
  tooltipBg: string
  tooltipText: string
  /** Low → high ends of a sequential scale (the regions map). */
  sequential: readonly [string, string]
}

const LIGHT: ChartPalette = {
  series: ['#C96A4F', '#1C2E45', '#7A9E86', '#D9A441', '#B8A994'],
  area: 'rgba(201, 106, 79, 0.12)',
  text: '#586577',
  grid: '#EDE6DA',
  surface: '#FFFFFF',
  tooltipBg: '#1C2E45',
  tooltipText: '#F4EFE6',
  sequential: ['#F6E6DF', '#B0553C'],
}

const DARK: ChartPalette = {
  series: ['#C96A4F', '#9DB0C8', '#7A9E86', '#D9A441', '#B8A994'],
  area: 'rgba(201, 106, 79, 0.18)',
  text: '#A9B4C2',
  grid: 'rgba(244, 239, 230, 0.08)',
  surface: '#17263A',
  tooltipBg: '#F4EFE6',
  tooltipText: '#1C2E45',
  sequential: ['#2C4058', '#E08A6E'],
}

export function useChartTheme() {
  const colorMode = useColorMode()
  const { localeProperties } = useI18n()
  const motion = usePreferredReducedMotion()

  const palette = computed(() => (colorMode.value === 'dark' ? DARK : LIGHT))
  const rtl = computed(() => localeProperties.value.dir !== 'ltr')
  const reducedMotion = computed(() => motion.value === 'reduce')

  const tooltip = computed<Partial<TooltipOptions>>(() => ({
    rtl: rtl.value,
    textDirection: rtl.value ? 'rtl' : 'ltr',
    backgroundColor: palette.value.tooltipBg,
    titleColor: palette.value.tooltipText,
    bodyColor: palette.value.tooltipText,
    titleFont: { family: CHART_FONT, weight: 600 },
    bodyFont: { family: CHART_FONT },
    padding: 10,
    cornerRadius: 6,
    boxPadding: 4,
    usePointStyle: true,
  }))

  /** Options every chart shares. Chart-specific options are merged on top. */
  const base = computed<ChartOptions>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: reducedMotion.value ? false : { duration: 400 },
    locale: rtl.value ? INTL_LOCALES.ar : INTL_LOCALES.en,
    font: { family: CHART_FONT },
    plugins: {
      legend: {
        rtl: rtl.value,
        textDirection: rtl.value ? 'rtl' : 'ltr',
        labels: { color: palette.value.text, font: { family: CHART_FONT }, usePointStyle: true, boxWidth: 8 },
      },
      tooltip: tooltip.value,
    },
  }))

  /** Axis styling for cartesian charts; the x axis is mirrored in RTL so time runs from the right. */
  function axes(options: { yTick?: (value: number) => string } = {}) {
    const p = palette.value
    return {
      x: {
        reverse: rtl.value,
        grid: { display: false },
        border: { color: p.grid },
        ticks: { color: p.text, font: { family: CHART_FONT }, maxRotation: 0, autoSkipPadding: 16 },
      },
      y: {
        position: rtl.value ? 'right' : 'left',
        beginAtZero: true,
        grid: { color: p.grid },
        border: { display: false },
        ticks: {
          color: p.text,
          font: { family: CHART_FONT },
          maxTicksLimit: 5,
          ...(options.yTick ? { callback: (value: number | string) => options.yTick!(Number(value)) } : {}),
        },
      },
    } as const
  }

  return { palette, rtl, reducedMotion, base, axes }
}
