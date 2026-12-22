<script setup lang="ts">
// Body of <MultiSelectFilter>'s popover, split out so the Command/Listbox code is fetched on first open.
import { Check } from '@lucide/vue'
import type { FilterOption } from './MultiSelectFilter.vue'

defineProps<{
  label: string
  options: FilterOption[]
  selected: Set<string>
  single: boolean
  searchable: boolean
  hasValue: boolean
}>()
const emit = defineEmits<{ toggle: [value: string], clear: [] }>()
const { t } = useI18n()
</script>

<template>
  <Command>
    <CommandInput v-if="searchable" :placeholder="t('filters.searchIn', { name: label })" />
    <CommandList>
      <CommandEmpty>{{ t('filters.noMatches') }}</CommandEmpty>
      <CommandGroup>
        <CommandItem v-for="option in options" :key="option.value" :value="option.value" @select.prevent="emit('toggle', option.value)">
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
    <template v-if="hasValue">
      <CommandSeparator />
      <div class="p-1">
        <Button variant="ghost" size="sm" class="w-full justify-center" @click="emit('clear')">
          {{ t('filters.clear') }}
        </Button>
      </div>
    </template>
  </Command>
</template>
