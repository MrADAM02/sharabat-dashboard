<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.analytics.title') })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.analytics.title')" :description="t('pages.analytics.description')" />
    <PagePlaceholder :milestone="4" />
  </div>
</template>
