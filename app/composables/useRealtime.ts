// Live events for pages and components: the recent events, whether live mode is on, a toggle, and
// on(type, handler) subscriptions that end with the calling component. Transport-agnostic.
import type { HubHandler } from '~/realtime/hub'
import type { RealtimeEventType } from '~/realtime/transport'

export function useRealtime() {
  const store = useRealtimeStore()

  function on<T extends RealtimeEventType>(type: T, handler: HubHandler<T>) {
    const off = store.on(type, handler)
    onScopeDispose(off)
    return off
  }

  return {
    events: computed(() => store.events),
    isLive: computed(() => store.isLive),
    toggle: store.toggle,
    on,
  }
}
