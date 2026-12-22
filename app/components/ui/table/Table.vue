<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from 'cn'

// Attributes (aria-label, …) go to the <table>, not the scroll container, so tables get their name.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div data-slot="table-container" class="relative w-full overflow-x-auto">
    <table data-slot="table" v-bind="$attrs" :class="cn('w-full caption-bottom text-sm', props.class)">
      <slot />
    </table>
  </div>
</template>
