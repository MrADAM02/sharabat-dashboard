<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.orders.title') })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.orders.title')" :description="t('pages.orders.description')" />
    <PagePlaceholder :milestone="2" />
  </div>
</template>
