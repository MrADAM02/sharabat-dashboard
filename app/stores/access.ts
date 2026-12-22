// Local draft of the role → permission matrix on the Users & Roles page. The mock API is stateless
// (Workers) and keeps enforcing the built-in map, so edits live only in this tab until reload.
import type { Permission, RoleDto } from '#shared/types/dto/access'
import type { RoleId } from '#shared/types/enums'

export const useAccessStore = defineStore('access', () => {
  const original = shallowRef<Partial<Record<RoleId, readonly Permission[]>>>({})
  const draft = ref<Partial<Record<RoleId, Permission[]>>>({})

  /** Takes the server's roles as the baseline; keeps an existing draft. */
  function init(roles: RoleDto[]) {
    original.value = Object.fromEntries(roles.map(r => [r.id, r.permissions]))
    for (const r of roles) draft.value[r.id] ??= [...r.permissions]
  }

  const has = (role: RoleId, permission: Permission) => draft.value[role]?.includes(permission) ?? false

  function toggle(role: RoleId, permission: Permission) {
    const list = draft.value[role] ?? []
    draft.value[role] = list.includes(permission) ? list.filter(p => p !== permission) : [...list, permission]
  }

  const changed = (role: RoleId, permission: Permission) =>
    has(role, permission) !== (original.value[role]?.includes(permission) ?? false)

  const changeCount = computed(() => {
    let n = 0
    for (const [role, perms] of Object.entries(original.value) as [RoleId, readonly Permission[]][]) {
      const now = new Set(draft.value[role] ?? [])
      for (const p of perms) if (!now.has(p)) n++
      for (const p of now) if (!perms.includes(p)) n++
    }
    return n
  })

  function reset() {
    draft.value = Object.fromEntries(Object.entries(original.value).map(([id, perms]) => [id, [...perms!]]))
  }

  return { draft, init, has, toggle, changed, changeCount, reset }
})
