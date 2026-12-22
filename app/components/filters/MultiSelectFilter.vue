<script setup lang="ts">
// Faceted filter button: a popover with a searchable checklist. `single` makes it a one-value picker.
import { CirclePlus } from '@lucide/vue'

export interface FilterOption { value: string, label: string, hint?: string }

const props = withDefaults(defineProps<{
  label: string
  options: FilterOption[]
  modelValue: string[]
  single?: boolean
  searchable?: boolean
}>(), { single: false, searchable: false })

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()
const open = ref(false)
const { t } = useI18n()

const selected = computed(() => new Set(props.modelValue))
const selectedLabels = computed(() => props.options.filter(o => selected.value.has(o.value)).map(o => o.label))

function toggle(value: string) {
  if (props.single) {
    emit('update:modelValue', selected.value.has(value) ? [] : [value])
    open.value = false
    return
  }
  const next = new Set(selected.value)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  // Keep the options' order so URLs are stable.
  emit('update:modelValue', props.options.filter(o => next.has(o.value)).map(o => o.value))
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button variant="outline" size="sm" class="border-dashed" :class="modelValue.length ? 'border-solid' : ''">
        <CirclePlus data-icon="inline-start" aria-hidden="true" />
        {{ label }}
        <template v-if="modelValue.length">
          <Separator orientation="vertical" class="mx-1 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center" />
          <Badge v-if="modelValue.length > 2" variant="secondary" class="rounded-sm px-1 font-normal">
            {{ t('filters.selected', { count: modelValue.length }) }}
          </Badge>
          <Badge v-for="text in selectedLabels.length <= 2 ? selectedLabels : []" v-else :key="text" variant="secondary" class="rounded-sm px-1 font-normal">
            {{ text }}
          </Badge>
        </template>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-60 p-0" align="start">
      <!-- The checklist (reka Command/Listbox) loads when the popover first opens. -->
      <LazyFilterChecklist
        :label="label"
        :options="options"
        :selected="selected"
        :single="single"
        :searchable="searchable"
        :has-value="modelValue.length > 0"
        @toggle="toggle"
        @clear="emit('update:modelValue', []); open = false"
      />
    </PopoverContent>
  </Popover>
</template>
