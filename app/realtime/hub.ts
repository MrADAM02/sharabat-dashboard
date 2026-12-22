// The core behind useRealtime(): subscribes to a transport, keeps the recent events, holds events
// back while the tab is hidden (delivered as one batch on return), and fans out to page handlers.
// Only imports from 'vue', so a unit test can run it against a fake transport.
import { ref, shallowRef } from 'vue'
import type { RealtimeEvent } from '#shared/types/realtime'
import { REALTIME_EVENT_TYPES, type RealtimeEventOf, type RealtimeEventType, type RealtimeTransport } from './transport'

export interface DeliveryMeta {
  /** True for events held back while the tab was hidden (skip toasts and per-event animation). */
  batched: boolean
}
export type HubHandler<T extends RealtimeEventType = RealtimeEventType> = (event: RealtimeEventOf<T>, meta: DeliveryMeta) => void
/** A handler stored without its event type (the registry keys by type, so calls always match). */
export type AnyHubHandler = (event: RealtimeEvent, meta: DeliveryMeta) => void

export interface RealtimeHubOptions {
  /** Drops events the user may not see (e.g. stock.low without inventory.read). */
  accepts?: (event: RealtimeEvent) => boolean
  /** While true, events are queued until flush(). */
  isHidden?: () => boolean
  /** How many recent events to keep (newest first). */
  bufferSize?: number
}

export function createRealtimeHub(transport: RealtimeTransport, options: RealtimeHubOptions = {}) {
  const size = options.bufferSize ?? 50
  const events = shallowRef<RealtimeEvent[]>([])
  const isLive = ref(false)
  const listeners = new Map<RealtimeEventType, Set<AnyHubHandler>>()
  const queued: RealtimeEvent[] = []

  function deliver(list: RealtimeEvent[], batched: boolean) {
    if (!list.length) return
    events.value = list.toReversed().concat(events.value).slice(0, size)
    for (const event of list) {
      for (const handler of listeners.get(event.type) ?? []) handler(event, { batched })
    }
  }

  function receive(event: RealtimeEvent) {
    if (!isLive.value) return
    if (options.accepts && !options.accepts(event)) return
    if (options.isHidden?.()) queued.push(event)
    else deliver([event], false)
  }
  for (const type of REALTIME_EVENT_TYPES) transport.on(type, receive)

  async function start() {
    if (isLive.value) return
    isLive.value = true
    try {
      await transport.start()
    }
    catch (e) {
      isLive.value = false
      throw e
    }
  }

  async function stop() {
    isLive.value = false
    queued.length = 0
    await transport.stop()
  }

  return {
    events,
    isLive,
    start,
    stop,
    toggle: () => (isLive.value ? stop() : start()),
    /** Delivers what was queued while hidden. */
    flush: () => deliver(queued.splice(0), true),
    /** Subscribes a handler; returns the unsubscribe function. */
    on<T extends RealtimeEventType>(type: T, handler: HubHandler<T>): () => void {
      let set = listeners.get(type)
      if (!set) listeners.set(type, (set = new Set()))
      set.add(handler as unknown as AnyHubHandler)
      return () => set.delete(handler as unknown as AnyHubHandler)
    },
    async dispose() {
      await stop()
      for (const type of REALTIME_EVENT_TYPES) transport.off(type, receive)
      listeners.clear()
      events.value = []
    },
  }
}

export type RealtimeHub = ReturnType<typeof createRealtimeHub>
