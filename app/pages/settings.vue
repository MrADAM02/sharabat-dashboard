<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.settings.title') })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.settings.title')" :description="t('pages.settings.description')" />
    <PagePlaceholder :milestone="4" />
  </div>
</template>
