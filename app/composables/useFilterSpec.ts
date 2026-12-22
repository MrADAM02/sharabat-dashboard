// FilterSpec ⇄ URL query. The URL is the source of truth, so a reload or a shared link restores the
// view. Parsing/serializing goes through shared/utils/filter-spec-query.ts only. (M3 adds the global
// filters store on top of this.)
import type { FilterSpec } from '#shared/types/filter-spec'
import { FILTER_SPEC_KEYS, parseFilterSpec, type RawQuery, serializeFilterSpec } from '#shared/utils/filter-spec-query'
import { riyadhToday } from '#shared/utils/riyadh-time'

export function useFilterSpec() {
  const route = useRoute()
  const router = useRouter()
  const { data: lookups } = useLookups()

  /** "Today" is the dataset's anchor date, the same context the server parses with. */
  const ctx = computed(() => ({ today: lookups.value?.dataset.anchorDate ?? riyadhToday() }))
  const spec = computed<FilterSpec>(() => parseFilterSpec(route.query as RawQuery, ctx.value).spec)

  /** Query keys that are not part of FilterSpec (e.g. ?order= for the drawer). */
  function pageQuery() {
    return Object.fromEntries(Object.entries(route.query).filter(([key]) => !FILTER_SPEC_KEYS.includes(key)))
  }

  /** Applies a patch. Any change except page/pageSize/sort goes back to page 1. */
  function update(patch: Partial<FilterSpec>) {
    const next: FilterSpec = { ...spec.value, ...patch }
    const resetsPage = Object.keys(patch).some(k => k !== 'page' && k !== 'pageSize' && k !== 'sort')
    if (resetsPage && patch.page === undefined) next.page = 1
    if ('coupon' in patch && !patch.coupon) delete next.coupon
    if ('q' in patch && !patch.q) delete next.q
    return router.replace({ query: { ...pageQuery(), ...serializeFilterSpec(next, ctx.value) } })
  }

  /** Sets or clears a page-owned query key, keeping the filters. */
  function setPageParam(key: string, value: string | undefined) {
    const rest = Object.fromEntries(Object.entries(route.query).filter(([k]) => k !== key))
    return router.replace({ query: value === undefined ? rest : { ...rest, [key]: value } })
  }

  return { spec, ctx, update, setPageParam }
}
