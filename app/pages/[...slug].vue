<script setup lang="ts">
const { t } = useI18n()
useHead({ title: () => t('pages.notFound.title') })
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
    <p class="text-6xl font-semibold text-primary tabular-nums">404</p>
    <h1 class="text-xl font-semibold">{{ t('pages.notFound.title') }}</h1>
    <p class="text-sm text-muted-foreground">{{ t('pages.notFound.description') }}</p>
    <Button as-child variant="outline">
      <NuxtLink to="/">{{ t('pages.notFound.back') }}</NuxtLink>
    </Button>
  </div>
</template>
