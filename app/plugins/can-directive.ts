// v-can="'orders.export'": the element shows only while the session has the permission, and follows
// role switches. It is hidden with an inline `display: none !important` (out of the layout, the
// accessibility tree and the tab order) rather than detached, because Vue keeps patching around it.
// Hiding is UX; the API refuses the action anyway. Use v-if="can(…)" when the content shouldn't mount.
import type { Directive, Ref } from 'vue'
import type { Permission } from '#shared/types/dto/access'

export default defineNuxtPlugin({
  name: 'can-directive',
  dependsOn: ['pinia'],
  setup(nuxtApp) {
    const auth = useAuthStore()
    const permissionOf = new WeakMap<HTMLElement, Ref<Permission>>()
    const stops = new WeakMap<HTMLElement, () => void>()

    const directive: Directive<HTMLElement, Permission> = {
      mounted(el, binding) {
        const permission = ref(binding.value)
        permissionOf.set(el, permission)
        stops.set(el, watchEffect(() => {
          if (auth.can(permission.value)) el.style.removeProperty('display')
          else el.style.setProperty('display', 'none', 'important')
        }))
      },
      updated(el, binding) {
        const permission = permissionOf.get(el)
        if (permission) permission.value = binding.value
      },
      beforeUnmount(el) {
        stops.get(el)?.()
      },
    }
    nuxtApp.vueApp.directive('can', directive)
  },
})
