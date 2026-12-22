// Live events for the signed-in session. Wraps a RealtimeHub around the transport (the simulator
// today, SignalR later: see app/realtime/signalr.ts). Pages use useRealtime(), never this store's
// hub or a transport directly. A new hub (and pool, already redacted for the role) per sign-in.
import type { RealtimeEvent } from '#shared/types/realtime'
import { type AnyHubHandler, createRealtimeHub, type HubHandler, type RealtimeHub } from '~/realtime/hub'
import { createSimulator, type SimulatorPool } from '~/realtime/simulator'
import type { RealtimeEventType, RealtimeTransport } from '~/realtime/transport'
import { analyticsApi } from '~/services/api/analytics'
import { inventoryApi } from '~/services/api/products'

/** The one place that chooses the transport. */
function createDefaultTransport(can: (p: 'inventory.read') => boolean): RealtimeTransport {
  return createSimulator({
    seed: Date.now() % 100_000,
    // Fewer events in a background tab (they are delivered as one batch on return anyway).
    slowdown: () => (document.hidden ? 6 : 1),
    loadPool: async (): Promise<SimulatorPool> => {
      const [activity, stock] = await Promise.all([
        analyticsApi.activity(50),
        can('inventory.read') ? inventoryApi.alerts() : Promise.resolve([]),
      ])
      const orders = activity.flatMap(e => (e.type === 'order.created' ? [e.data] : []))
      const channelOf = new Map(orders.map(o => [o.id, o.channel]))
      const carriers: SimulatorPool['carriers'] = {}
      for (const e of activity) {
        const channel = e.type === 'order.shipped' ? channelOf.get(e.data.orderId) : undefined
        if (channel && e.type === 'order.shipped') (carriers[channel] ??= []).push(e.data.carrier)
      }
      return { orders, stock, carriers }
    },
  })
}

export const useRealtimeStore = defineStore('realtime', () => {
  const auth = useAuthStore()
  /** The user's choice (live or paused), kept across reloads. */
  const enabled = useLocalStorage('sharabat-live', true)
  const visibility = useDocumentVisibility()
  const hub = shallowRef<RealtimeHub | null>(null)
  const listeners = new Map<RealtimeEventType, Set<AnyHubHandler>>()

  const events = computed<RealtimeEvent[]>(() => hub.value?.events.value ?? [])
  const isLive = computed(() => hub.value?.isLive.value ?? false)

  function connect() {
    const next = createRealtimeHub(createDefaultTransport(auth.can), {
      accepts: e => e.type !== 'stock.low' || auth.can('inventory.read'),
      isHidden: () => visibility.value === 'hidden',
    })
    for (const type of ['order.created', 'order.shipped', 'stock.low'] as const) {
      next.on(type, (event, meta) => {
        for (const handler of listeners.get(type) ?? []) handler(event, meta)
      })
    }
    hub.value = next
  }

  function sync() {
    const current = hub.value
    if (!current) return
    if (enabled.value && !current.isLive.value) current.start().catch(() => {})
    else if (!enabled.value && current.isLive.value) current.stop()
  }

  if (import.meta.client) {
    // Reconnect on every sign-in and role switch; disconnect on sign-out.
    watch([() => auth.generation, () => auth.isAuthenticated], () => {
      hub.value?.dispose()
      hub.value = null
      if (auth.isAuthenticated) connect()
      sync()
    }, { immediate: true })
    watch(enabled, sync)
    watch(visibility, v => v === 'visible' && hub.value?.flush())
  }

  function on<T extends RealtimeEventType>(type: T, handler: HubHandler<T>): () => void {
    let set = listeners.get(type)
    if (!set) listeners.set(type, (set = new Set()))
    set.add(handler as unknown as AnyHubHandler)
    return () => set.delete(handler as unknown as AnyHubHandler)
  }

  return { enabled, events, isLive, on, toggle: () => (enabled.value = !enabled.value) }
})
