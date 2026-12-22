<script setup lang="ts">
// Debounced search input bound to FilterSpec.q.
import { Search } from '@lucide/vue'

const props = defineProps<{ placeholder: string }>()
const { spec, update } = useFilterSpec()

const value = ref(spec.value.q ?? '')
watch(() => spec.value.q, q => (value.value = q ?? ''))
const apply = useDebounceFn((v: string) => update({ q: v.trim() || undefined }), 300)
</script>

<template>
  <div class="relative w-full sm:w-64">
    <Search class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    <Input
      v-model="value"
      type="search"
      class="h-8 ps-8"
      :placeholder="props.placeholder"
      :aria-label="props.placeholder"
      @update:model-value="v => apply(String(v))"
    />
  </div>
</template>
