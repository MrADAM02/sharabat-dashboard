<script setup lang="ts">
// Tiny SVG trend line for KPI cards (no chart library). Time runs from the inline start, so the
// drawing is mirrored in RTL. Decorative: the card states the numbers.
const props = defineProps<{ values: number[] }>()

const paths = computed(() => {
  const v = props.values
  if (v.length < 2) return null
  const min = Math.min(...v)
  const max = Math.max(...v)
  const span = max - min || 1
  const pts = v.map((value, i) => [(i / (v.length - 1)) * 100, 30 - ((value - min) / span) * 28] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join('')
  return { line, area: `${line}L100,32L0,32Z` }
})
</script>

<template>
  <svg v-if="paths" viewBox="0 0 100 32" preserveAspectRatio="none" class="rtl:-scale-x-100" aria-hidden="true" focusable="false">
    <path :d="paths.area" fill="currentColor" fill-opacity="0.12" />
    <path :d="paths.line" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
  </svg>
</template>
