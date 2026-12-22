// Signed out → /login (keeping where the user was going). Signed in on /login → home.
// A page's definePageMeta({ permission }) is checked here; without it the user lands on the
// Overview with a toast. The API refuses the data anyway.
import { notify } from '~/lib/notify'

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()
  await auth.ensure()

  if (to.path === '/login') {
    if (auth.isAuthenticated) return navigateTo(typeof to.query.redirect === 'string' ? to.query.redirect : '/', { replace: true })
    return
  }
  if (!auth.isAuthenticated) {
    return navigateTo({ path: '/login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }, { replace: true })
  }
  const permission = to.meta.permission
  if (permission && !auth.can(permission)) {
    const { $i18n } = useNuxtApp()
    notify.error($i18n.t('auth.forbiddenPage'))
    return navigateTo('/', { replace: true })
  }
})
