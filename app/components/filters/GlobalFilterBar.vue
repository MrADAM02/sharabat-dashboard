<script setup lang="ts">
// The global filters (date range, compare, channels, regions, collections). They live in the URL like
// every filter, and the filters store carries them from page to page (useFilterSync).
import { RotateCcw } from '@lucide/vue'
import type { FilterSpec } from '#shared/types/filter-spec'
import { CHANNELS, COLLECTIONS } from '#shared/utils/enum-values'
import { defaultFilterSpec } from '#shared/utils/filter-spec-query'

withDefaults(defineProps<{ compare?: boolean }>(), { compare: true })
const { t } = useI18n()
const { data: lookups, label, text } = useLookups()
const { spec, ctx, update } = useFilterSpec()

const options = computed(() => ({
  channels: CHANNELS.map(c => ({ value: c, label: label('channels', c) })),
  regions: (lookups.value?.regions ?? []).map(r => ({ value: r.code, label: text(r.name) })),
  collections: COLLECTIONS.map(c => ({ value: c, label: label('collections', c) })),
}))

const defaults = computed(() => defaultFilterSpec(ctx.value))
const changed = computed(() => {
  const s = spec.value
  const d = defaults.value
  return s.from !== d.from || s.to !== d.to || s.compare !== d.compare || s.channels.length > 0 || s.regions.length > 0 || s.collections.length > 0
})

function reset() {
  const d = defaults.value
  update({ from: d.from, to: d.to, compare: d.compare, channels: [], regions: [], collections: [] })
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" role="group" :aria-label="t('filters.global')">
    <DateRangePicker
      v-if="lookups"
      :from="spec.from"
      :to="spec.to"
      :today="ctx.today"
      :first-date="lookups.dataset.firstDate"
      @change="range => update(range)"
    />
    <Skeleton v-else class="h-8 w-36" />
    <CompareSelect v-if="compare" :model-value="spec.compare" @update:model-value="v => update({ compare: v })" />
    <MultiSelectFilter :label="t('filters.channels')" :options="options.channels" :model-value="spec.channels" @update:model-value="v => update({ channels: v as FilterSpec['channels'] })" />
    <MultiSelectFilter :label="t('filters.regions')" :options="options.regions" searchable :model-value="spec.regions" @update:model-value="v => update({ regions: v })" />
    <MultiSelectFilter :label="t('filters.collections')" :options="options.collections" :model-value="spec.collections" @update:model-value="v => update({ collections: v as FilterSpec['collections'] })" />
    <Button v-if="changed" variant="ghost" size="sm" @click="reset">
      <RotateCcw data-icon="inline-start" aria-hidden="true" />
      {{ t('filters.reset') }}
    </Button>
  </div>
</template>
