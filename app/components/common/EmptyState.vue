<script setup lang="ts">
import { SearchX } from '@lucide/vue'

defineProps<{ title: string, body?: string }>()
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-3 py-14 text-center">
    <div class="rounded-full bg-muted p-3">
      <SearchX class="size-6 text-muted-foreground" aria-hidden="true" />
    </div>
    <div class="space-y-1">
      <p class="font-medium">
        {{ title }}
      </p>
      <p v-if="body" class="text-sm text-muted-foreground max-w-md">
        {{ body }}
      </p>
    </div>
    <slot />
  </div>
</template>
