/**
 * Arabic is the default for everyone (browser-language detection is off). An explicit choice
 * is stored in a cookie and restored before the app mounts, so there is no flash of Arabic.
 */
export default defineNuxtPlugin(async (nuxtApp) => {
  const i18n = nuxtApp.$i18n
  const saved = useCookie<string | null>('sharabat_locale', {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })

  const available = i18n.availableLocales as string[]
  if (saved.value && saved.value !== i18n.locale.value && available.includes(saved.value)) {
    await i18n.setLocale(saved.value as typeof i18n.locale.value)
  }

  watch(i18n.locale, (value) => {
    saved.value = value
  })
})
