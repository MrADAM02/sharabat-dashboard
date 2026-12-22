<script setup lang="ts">
defineProps<{ title: string, body?: string }>()
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-3 py-12 text-center">
    <EmptyIllustration />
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
