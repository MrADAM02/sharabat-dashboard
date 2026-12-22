<script setup lang="ts">
import { ArrowRightIcon } from '@lucide/vue'

definePageMeta({ layout: 'auth' })

const { t } = useI18n()
useHead({ title: () => t('pages.login.title') })
</script>

<template>
  <div class="flex w-full max-w-md flex-col items-center gap-6 text-center">
    <BrandLogo :size="180" />
    <div class="space-y-1">
      <h1 class="text-2xl font-semibold tracking-tight">{{ t('pages.login.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ t('pages.login.description') }}</p>
    </div>
    <PagePlaceholder :milestone="5" class="w-full text-start" />
    <Button as-child>
      <NuxtLink to="/">
        {{ t('nav.overview') }}
        <ArrowRightIcon class="rtl:rotate-180" />
      </NuxtLink>
    </Button>
  </div>
</template>
