// Demo session (SessionDto) and the one permission check the UI uses: can(). Never compare roles.
import type { Permission, SessionDto } from '#shared/types/dto/access'
import type { RoleId } from '#shared/types/enums'
import { authApi } from '~/services/api/auth'

export const useAuthStore = defineStore('auth', () => {
  const session = shallowRef<SessionDto | null>(null)
  /** Changes on every sign-in, so pages can remount and refetch for the new role. */
  const generation = ref(0)
  let restoring: Promise<void> | null = null
  let restored = false

  const permissions = computed(() => new Set(session.value?.permissions ?? []))
  const isAuthenticated = computed(() => !!session.value)
  const can = (permission: Permission) => permissions.value.has(permission)

  /** Loads the current session once (401 = signed out). Called by the route middleware. */
  function ensure(): Promise<void> {
    if (restored) return Promise.resolve()
    restoring ??= authApi.session()
      .then(s => (session.value = s))
      .catch(() => (session.value = null))
      .then(() => { restored = true })
      .finally(() => (restoring = null))
    return restoring
  }

  async function login(roleId: RoleId) {
    session.value = await authApi.demoLogin(roleId)
    restored = true
    generation.value++
  }

  async function logout() {
    await authApi.logout().catch(() => {})
    clear()
  }

  /** Forget the session locally (logout, or a 401 from the API). */
  function clear() {
    session.value = null
    restored = true
  }

  return { session, generation, permissions, isAuthenticated, can, ensure, login, logout, clear }
})
