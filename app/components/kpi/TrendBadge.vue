<script setup lang="ts">
// ▲/▼ change versus the comparison range. `invert` is for metrics where up is bad (return rate).
import { ArrowDown, ArrowUp, Minus } from '@lucide/vue'

const props = defineProps<{ changePct: number | null, invert?: boolean }>()
const { t } = useI18n()
const { percent } = useFormat()

const direction = computed(() => (props.changePct === null ? null : props.changePct > 0 ? 'up' : props.changePct < 0 ? 'down' : 'flat'))
const good = computed(() => (direction.value === 'flat' ? null : (direction.value === 'up') !== !!props.invert))
const text = computed(() => (props.changePct === null ? '' : percent(props.changePct / 100, { signed: true })))
const srText = computed(() => {
  if (direction.value === null) return ''
  return t(`kpi.trend.${direction.value}`, { value: percent(Math.abs(props.changePct!) / 100) })
})
</script>

<template>
  <span
    v-if="direction"
    class="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums"
    :class="good === null ? 'bg-muted text-muted-foreground' : good ? 'bg-success/15 text-success-text' : 'bg-destructive/10 text-destructive'"
  >
    <ArrowUp v-if="direction === 'up'" class="size-3" aria-hidden="true" />
    <ArrowDown v-else-if="direction === 'down'" class="size-3" aria-hidden="true" />
    <Minus v-else class="size-3" aria-hidden="true" />
    <span aria-hidden="true" dir="ltr">{{ text }}</span>
    <span class="sr-only">{{ srText }}</span>
  </span>
</template>
