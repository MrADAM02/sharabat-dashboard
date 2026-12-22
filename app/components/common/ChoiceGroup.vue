<script setup lang="ts" generic="T extends string">
// Segmented choice built on native radio inputs (keyboard and screen-reader behaviour for free).
import type { Component } from 'vue'

const props = defineProps<{
  label: string
  name: string
  options: { value: T, label: string, icon?: Component, lang?: string }[]
  modelValue: T
}>()
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
</script>

<template>
  <fieldset>
    <legend class="sr-only">{{ props.label }}</legend>
    <div class="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1">
      <label v-for="option in options" :key="option.value" class="relative">
        <input
          type="radio"
          class="peer sr-only"
          :name="name"
          :value="option.value"
          :checked="modelValue === option.value"
          @change="emit('update:modelValue', option.value)"
        >
        <span
          class="flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors peer-checked:bg-card peer-checked:text-foreground peer-checked:shadow-xs peer-focus-visible:outline-2 peer-focus-visible:outline-ring"
          :lang="option.lang"
        >
          <component :is="option.icon" v-if="option.icon" class="size-4" aria-hidden="true" />
          {{ option.label }}
        </span>
      </label>
    </div>
  </fieldset>
</template>
