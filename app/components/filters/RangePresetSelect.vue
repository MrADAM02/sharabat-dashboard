<script setup lang="ts">
// Date range presets for list pages. Temporary: M3 replaces it with the global DateRangePicker.
import { CalendarRange } from '@lucide/vue'
import type { IsoDate } from '#shared/types/common'
import { addDays } from '#shared/utils/riyadh-time'

const props = defineProps<{ from: IsoDate, to: IsoDate, today: IsoDate, firstDate: IsoDate }>()
const emit = defineEmits<{ change: [range: { from: IsoDate, to: IsoDate }] }>()
const { t } = useI18n()
const { date } = useFormat()

const presets = computed(() => [
  { key: 'last7', from: addDays(props.today, -6) },
  { key: 'last30', from: addDays(props.today, -29) },
  { key: 'last90', from: addDays(props.today, -89) },
  { key: 'last365', from: addDays(props.today, -364) },
  { key: 'all', from: props.firstDate },
].map(p => ({ ...p, to: props.today })))

const current = computed(() => presets.value.find(p => p.from === props.from && p.to === props.to)?.key ?? 'custom')
const rangeText = computed(() => t('filters.rangeText', { from: date(props.from, 'medium'), to: date(props.to, 'medium') }))

function onChange(key: unknown) {
  const preset = presets.value.find(p => p.key === key)
  if (preset) emit('change', { from: preset.from, to: preset.to })
}
</script>

<template>
  <Select :model-value="current" @update:model-value="onChange">
    <SelectTrigger size="sm" :aria-label="t('filters.dateRange')" :title="rangeText">
      <CalendarRange aria-hidden="true" />
      <SelectValue>{{ t(`filters.presets.${current}`) }}</SelectValue>
    </SelectTrigger>
    <SelectContent>
      <SelectItem v-for="p in presets" :key="p.key" :value="p.key">
        {{ t(`filters.presets.${p.key}`) }}
      </SelectItem>
      <SelectItem v-if="current === 'custom'" value="custom" disabled>
        {{ rangeText }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>
