<script setup lang="ts">
// Logos render as <img>, never inline: all brand SVGs share id="sock-body" (see CLAUDE.md).
// The dark variant swaps in purely with the .dark class, no JS.
withDefaults(defineProps<{ showName?: boolean }>(), { showName: true })
</script>

<template>
  <span class="flex items-center gap-2.5">
    <span class="relative size-8 shrink-0">
      <img src="/brand/sharabat-icon.svg" alt="" class="size-8 dark:hidden" width="32" height="32">
      <img src="/brand/sharabat-icon-dark.svg" alt="" class="hidden size-8 dark:block" width="32" height="32">
    </span>
    <span v-if="showName" class="flex flex-col leading-none">
      <span class="text-base font-semibold tracking-tight" lang="en">Sharabat</span>
      <span class="mt-0.5 text-sm font-medium text-muted-foreground" lang="ar">شرابات</span>
    </span>
    <span v-else class="sr-only">Sharabat · شرابات</span>
  </span>
</template>
