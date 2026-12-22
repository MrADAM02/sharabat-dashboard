// Keeps the filters store and the URL in sync both ways (installed once by plugins/filter-sync.client.ts):
// - URL → store: after every navigation, the store captures the page's global filter keys;
// - store → URL: navigating to another page whose link doesn't set a global filter adds it, so the
//   date range or channel filter chosen on Overview is still applied on Orders (and vice versa).
// Pages with definePageMeta({ globalFilters: false }) (login, users, settings) neither get the keys nor
// reset the remembered ones, so Orders → Settings → Orders keeps the range.
import type { Router } from 'vue-router'

export function useFilterSync(router: Router) {
  const store = useFiltersStore()
  store.capture(router.currentRoute.value.query)

  router.beforeEach((to, from) => {
    if (to.path === from.path || to.meta.globalFilters === false) return
    const query = store.carryInto(to.query)
    // Returning a location redirects the same navigation (push stays push, replace stays replace).
    if (query) return { path: to.path, query, hash: to.hash }
  })
  router.afterEach((to) => {
    if (to.meta.globalFilters !== false) store.capture(to.query)
  })
}
