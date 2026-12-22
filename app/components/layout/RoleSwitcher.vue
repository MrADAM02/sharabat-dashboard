<script setup lang="ts">
// Who is signed in, and a quick switch between the four demo roles (re-login + refetch). The role id
// is only a value to sign in with; what the UI shows is decided by permissions (can()).
import { LogOutIcon, UserRoundIcon } from '@lucide/vue'
import { notify } from '~/lib/notify'
import type { RoleId } from '#shared/types/enums'
import { isOneOf, ROLE_IDS } from '#shared/utils/enum-values'

const { t } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const busy = ref(false)

const user = computed(() => auth.session?.user)

/** The radio group only emits when the choice changes, i.e. for another role. */
async function switchTo(value: unknown) {
  if (busy.value || !isOneOf(ROLE_IDS, value)) return
  const roleId: RoleId = value
  busy.value = true
  try {
    await auth.login(roleId)
    notify.success(t('auth.signedInAs', { role: t(`roles.${roleId}`) }))
    // The open page may not be allowed for the new role.
    const permission = route.meta.permission
    if (permission && !auth.can(permission)) {
      notify.error(t('auth.forbiddenPage'))
      await navigateTo('/', { replace: true })
    }
  }
  catch (e) {
    notify.error(t('auth.loginFailed'), { description: (e as Error).message })
  }
  finally {
    busy.value = false
  }
}

async function signOut() {
  await auth.logout()
  await navigateTo('/login')
}
</script>

<template>
  <DropdownMenu v-if="user">
    <DropdownMenuTrigger as-child>
      <Button variant="outline" size="sm" :disabled="busy">
        <UserRoundIcon aria-hidden="true" />
        <span class="sr-only">{{ t('roles.label') }}: </span>
        <span class="hidden sm:inline">{{ t(`roles.${user.roleId}`) }}</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="min-w-56">
      <DropdownMenuLabel class="font-normal">
        <p class="font-medium">{{ user.name }}</p>
        <p class="text-xs text-muted-foreground" dir="ltr">{{ user.email }}</p>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuLabel class="text-xs text-muted-foreground">{{ t('auth.switchRole') }}</DropdownMenuLabel>
      <DropdownMenuRadioGroup :model-value="user.roleId" @update:model-value="switchTo">
        <DropdownMenuRadioItem v-for="id in ROLE_IDS" :key="id" :value="id">
          {{ t(`roles.${id}`) }}
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem @select="signOut">
        <LogOutIcon class="rtl:rotate-180" aria-hidden="true" />
        {{ t('auth.signOut') }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
