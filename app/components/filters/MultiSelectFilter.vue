<script setup lang="ts">
// Faceted filter button: a popover with a searchable checklist. `single` makes it a one-value picker.
import { Check, CirclePlus } from '@lucide/vue'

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
      <Command>
        <CommandInput v-if="searchable" :placeholder="t('filters.searchIn', { name: label })" />
        <CommandList>
          <CommandEmpty>{{ t('filters.noMatches') }}</CommandEmpty>
          <CommandGroup>
            <CommandItem v-for="option in options" :key="option.value" :value="option.value" @select.prevent="toggle(option.value)">
              <span
                class="flex size-4 shrink-0 items-center justify-center border border-primary"
                :class="[single ? 'rounded-full' : 'rounded-sm', selected.has(option.value) ? 'bg-primary text-primary-foreground' : 'opacity-60']"
                aria-hidden="true"
              >
                <Check v-if="selected.has(option.value)" class="size-3" />
              </span>
              <span class="truncate">{{ option.label }}</span>
              <span v-if="option.hint" class="ms-auto ps-2 text-xs text-muted-foreground">{{ option.hint }}</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
        <template v-if="modelValue.length">
          <CommandSeparator />
          <div class="p-1">
            <Button variant="ghost" size="sm" class="w-full justify-center" @click="emit('update:modelValue', []); open = false">
              {{ t('filters.clear') }}
            </Button>
          </div>
        </template>
      </Command>
    </PopoverContent>
  </Popover>
</template>
