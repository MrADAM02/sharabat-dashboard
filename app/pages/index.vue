<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.overview.title') })
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.overview.title')" :description="t('pages.overview.description')" />
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
      <Card v-for="n in 4" :key="n">
        <CardContent class="space-y-3">
          <Skeleton class="h-4 w-24" />
          <Skeleton class="h-8 w-32" />
          <Skeleton class="h-3 w-20" />
        </CardContent>
      </Card>
    </div>
    <PagePlaceholder :milestone="3" />
  </div>
</template>
