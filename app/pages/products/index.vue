<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.products.title') })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.products.title')" :description="t('pages.products.description')" />
    <PagePlaceholder :milestone="4" />
  </div>
</template>
