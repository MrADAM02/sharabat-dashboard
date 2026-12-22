// Loads data from a service and refetches when its inputs change. Keeps the previous data while
// refetching (no table flicker), aborts superseded requests, and exposes a typed ApiError.
import type { WatchSource } from 'vue'
import { type ApiError, isAbortError, toApiError } from '~/services/api/client'

export interface ApiQueryOptions {
  /** Refetch when any of these change. */
  watch: WatchSource[]
  /** Skip fetching while false (e.g. until lookups are loaded). */
  enabled?: () => boolean
}

export function useApiQuery<T>(fetcher: (signal: AbortSignal) => Promise<T>, options: ApiQueryOptions) {
  const data = shallowRef<T>()
  const error = shallowRef<ApiError | null>(null)
  const pending = ref(false)
  let controller: AbortController | null = null

  async function refresh() {
    if (options.enabled && !options.enabled()) return
    controller?.abort()
    const current = (controller = new AbortController())
    pending.value = true
    error.value = null
    try {
      const result = await fetcher(current.signal)
      if (current === controller) data.value = result
    }
    catch (e) {
      if (current === controller && !isAbortError(e)) error.value = toApiError(e)
    }
    finally {
      if (current === controller) pending.value = false
    }
  }

  watch(options.watch, refresh, { immediate: true, deep: true })
  onScopeDispose(() => controller?.abort())

  return { data, error, pending, refresh }
}
