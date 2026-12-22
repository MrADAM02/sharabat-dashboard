<script setup lang="ts">
import { LanguagesIcon } from '@lucide/vue'

const { t, locale, setLocale } = useI18n()
const other = computed(() => (locale.value === 'ar' ? 'en' : 'ar'))
</script>

<template>
  <Button variant="ghost" size="sm" :aria-label="t('locale.label')" @click="setLocale(other)">
    <LanguagesIcon />
    <span :lang="other">{{ t('locale.switchTo') }}</span>
  </Button>
</template>
