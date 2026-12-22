<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.customers.title') })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.customers.title')" :description="t('pages.customers.description')" />
    <PagePlaceholder :milestone="4" />
  </div>
</template>
