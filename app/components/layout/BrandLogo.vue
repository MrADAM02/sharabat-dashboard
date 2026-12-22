<script setup lang="ts">
// Stacked logo (sock + bilingual wordmark) for the login screen. <img> only, see BrandMark.vue.
withDefaults(defineProps<{ size?: number }>(), { size: 160 })
</script>

<template>
  <span class="inline-block" :style="{ width: `${size}px`, height: `${size}px` }">
    <img src="/brand/sharabat-logo.svg" alt="Sharabat · شرابات" class="size-full dark:hidden">
    <img src="/brand/sharabat-logo-dark.svg" alt="Sharabat · شرابات" class="hidden size-full dark:block">
  </span>
</template>
