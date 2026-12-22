// The global part of FilterSpec (date range, compare, channels, regions, collections), so it follows
// the user from page to page. The URL stays the source of truth: this store only remembers the global
// query keys of the current page (useFilterSync captures them after each navigation) and adds them to
// links that don't set them. Pages read the full spec with useFilterSpec().
import type { LocationQuery } from 'vue-router'
import { GLOBAL_FILTER_GROUPS, GLOBAL_FILTER_KEYS } from '#shared/utils/filter-spec-query'

type QueryValue = LocationQuery[string]

export const useFiltersStore = defineStore('filters', () => {
  const globalQuery = ref<Record<string, QueryValue>>({})

  /** Remembers the global keys of the page the user is on. */
  function capture(query: LocationQuery) {
    globalQuery.value = Object.fromEntries(Object.entries(query).filter(([key]) => GLOBAL_FILTER_KEYS.includes(key)))
  }

  /** `query` plus the remembered value of every global group it doesn't set, or null if nothing to add. */
  function carryInto(query: LocationQuery): LocationQuery | null {
    const added: Record<string, QueryValue> = {}
    for (const group of GLOBAL_FILTER_GROUPS) {
      if (group.some(key => key in query)) continue
      for (const key of group) if (globalQuery.value[key] !== undefined) added[key] = globalQuery.value[key]
    }
    return Object.keys(added).length ? { ...query, ...added } : null
  }

  return { globalQuery, capture, carryInto }
})
