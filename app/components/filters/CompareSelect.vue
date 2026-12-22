<script setup lang="ts">
import { GitCompareArrows } from '@lucide/vue'
import type { CompareMode } from '#shared/types/enums'
import { COMPARE_MODES } from '#shared/utils/enum-values'

defineProps<{ modelValue: CompareMode }>()
const emit = defineEmits<{ 'update:modelValue': [value: CompareMode] }>()
const { t } = useI18n()

function onChange(value: unknown) {
  if (typeof value === 'string' && (COMPARE_MODES as readonly string[]).includes(value)) emit('update:modelValue', value as CompareMode)
}
</script>

<template>
  <Select :model-value="modelValue" @update:model-value="onChange">
    <SelectTrigger size="sm" :aria-label="t('filters.compare.label')">
      <GitCompareArrows aria-hidden="true" />
      <SelectValue>{{ t(`filters.compare.${modelValue}`) }}</SelectValue>
    </SelectTrigger>
    <SelectContent>
      <SelectItem v-for="mode in COMPARE_MODES" :key="mode" :value="mode">
        {{ t(`filters.compare.${mode}`) }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>
