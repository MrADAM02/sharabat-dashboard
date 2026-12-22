import { configureApi } from '~/services/api/client'

export default defineNuxtPlugin({
  name: 'api',
  dependsOn: ['pinia'],
  setup() {
    const auth = useAuthStore()
    const router = useRouter()
    configureApi({
      baseURL: useRuntimeConfig().public.apiBase,
      onUnauthorized: () => {
        if (!auth.isAuthenticated) return
        auth.clear()
        const current = router.currentRoute.value
        if (current.path !== '/login') router.replace({ path: '/login', query: { redirect: current.fullPath } })
      },
    })
  },
})
