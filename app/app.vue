<script setup lang="ts">
import { ConfigProvider } from 'reka-ui'
import { Toaster } from '@/components/ui/sonner'
import 'vue-sonner/style.css'

const { t, locale, localeProperties } = useI18n()
const auth = useAuthStore()
/** A new sign-in (role switch) remounts the page, so every widget refetches for the new role. */
const pageKey = (route: { path: string }) => `${route.path}#${auth.generation}`

const dir = computed<'rtl' | 'ltr'>(() => (localeProperties.value.dir === 'ltr' ? 'ltr' : 'rtl'))

useHead({
  htmlAttrs: {
    lang: () => localeProperties.value.language ?? locale.value,
    dir,
  },
  titleTemplate: title => (title ? `${title} · ${t('app.title')}` : t('app.title')),
})

// Toasts sit on the inline-end side: bottom-left in Arabic, bottom-right in English.
const toastPosition = computed(() => (dir.value === 'rtl' ? 'bottom-left' : 'bottom-right'))
</script>

<template>
  <ConfigProvider :dir="dir" :locale="locale">
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage :page-key="pageKey" />
    </NuxtLayout>
    <Toaster :dir="dir" :position="toastPosition" rich-colors />
  </ConfigProvider>
</template>
