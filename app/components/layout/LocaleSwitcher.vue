<script setup lang="ts">
import { LanguagesIcon } from '@lucide/vue'

const { t, locale, setLocale } = useI18n()
const other = computed(() => (locale.value === 'ar' ? 'en' : 'ar'))
</script>

<template>
  <Button variant="ghost" size="sm" @click="setLocale(other)">
    <LanguagesIcon aria-hidden="true" />
    <span class="sr-only">{{ t('locale.label') }}: </span>
    <span :lang="other">{{ t('locale.switchTo') }}</span>
  </Button>
</template>
