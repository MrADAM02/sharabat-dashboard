<script setup lang="ts">
// Demo sign-in: one card per role. POST /api/auth/demo-login sets the role cookie; the auth store
// keeps the SessionDto. Then back to where the user was going (?redirect=) or the Overview.
import { HeadsetIcon, LoaderCircleIcon, MegaphoneIcon, ShieldCheckIcon, StoreIcon } from '@lucide/vue'
import type { Component } from 'vue'
import { notify } from '~/lib/notify'
import type { RoleId } from '#shared/types/enums'
import { ROLE_IDS } from '#shared/utils/enum-values'

definePageMeta({ layout: 'auth', globalFilters: false })

const { t } = useI18n()
useHead({ title: () => t('pages.login.title') })

const auth = useAuthStore()
const route = useRoute()
const pending = ref<RoleId | null>(null)

const ICONS: Record<RoleId, Component> = { admin: ShieldCheckIcon, storeManager: StoreIcon, marketing: MegaphoneIcon, support: HeadsetIcon }

/** Only same-app paths, so ?redirect= can't send anyone elsewhere. */
const redirect = computed(() => {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/'
})

async function signIn(roleId: RoleId) {
  if (pending.value) return
  pending.value = roleId
  try {
    await auth.login(roleId)
    await navigateTo(redirect.value, { replace: true })
  }
  catch (e) {
    notify.error(t('auth.loginFailed'), { description: (e as Error).message })
  }
  finally {
    pending.value = null
  }
}
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col items-center gap-8">
    <BrandLogo :size="150" />
    <div class="space-y-1 text-center">
      <h1 class="text-2xl font-semibold tracking-tight">{{ t('pages.login.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ t('pages.login.description') }}</p>
    </div>

    <ul class="grid w-full gap-4 sm:grid-cols-2">
      <li v-for="id in ROLE_IDS" :key="id">
        <button
          type="button"
          class="flex h-full w-full items-start gap-4 rounded-xl border bg-card p-5 text-start shadow-xs transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
          :disabled="!!pending"
          :aria-busy="pending === id"
          @click="signIn(id)"
        >
          <span class="rounded-lg bg-muted p-2.5">
            <LoaderCircleIcon v-if="pending === id" class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <component :is="ICONS[id]" v-else class="size-5 text-link" aria-hidden="true" />
          </span>
          <span class="min-w-0 space-y-1">
            <span class="block font-semibold">{{ t('auth.signInAs', { role: t(`roles.${id}`) }) }}</span>
            <span class="block text-sm text-muted-foreground">{{ t(`auth.roleDescriptions.${id}`) }}</span>
          </span>
        </button>
      </li>
    </ul>
    <p class="max-w-md text-center text-xs text-muted-foreground">{{ t('auth.demoNote') }}</p>
  </div>
</template>
