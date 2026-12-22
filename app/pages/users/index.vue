<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.users.title') })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.users.title')" :description="t('pages.users.description')" />
    <PagePlaceholder :milestone="4" />
  </div>
</template>
