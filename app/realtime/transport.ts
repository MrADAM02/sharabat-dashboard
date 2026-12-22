// The seam between the app and its live event source. Shaped like SignalR's HubConnection
// (start/stop/on/off, event name = hub method name), so the future signalr.ts transport drops in
// behind useRealtime() without page changes. Today the only implementation is the simulator.
import type { RealtimeEvent } from '#shared/types/realtime'

export type RealtimeEventType = RealtimeEvent['type']
export type RealtimeEventOf<T extends RealtimeEventType> = Extract<RealtimeEvent, { type: T }>
export type RealtimeHandler<T extends RealtimeEventType = RealtimeEventType> = (event: RealtimeEventOf<T>) => void

export const REALTIME_EVENT_TYPES = ['order.created', 'order.shipped', 'stock.low'] as const satisfies readonly RealtimeEventType[]

export interface RealtimeTransport {
  /** Connects and starts delivering events. Resolves once connected. */
  start: () => Promise<void>
  /** Disconnects. Handlers stay registered for the next start(). */
  stop: () => Promise<void>
  on: <T extends RealtimeEventType>(type: T, handler: RealtimeHandler<T>) => void
  off: <T extends RealtimeEventType>(type: T, handler: RealtimeHandler<T>) => void
}

/** Handler registry shared by transports that emit locally (the simulator, test fakes). */
export function createEmitter() {
  const handlers = new Map<RealtimeEventType, Set<(event: RealtimeEvent) => void>>()
  return {
    on<T extends RealtimeEventType>(type: T, handler: RealtimeHandler<T>) {
      let set = handlers.get(type)
      if (!set) handlers.set(type, (set = new Set()))
      set.add(handler as unknown as (event: RealtimeEvent) => void)
    },
    off<T extends RealtimeEventType>(type: T, handler: RealtimeHandler<T>) {
      handlers.get(type)?.delete(handler as unknown as (event: RealtimeEvent) => void)
    },
    emit(event: RealtimeEvent) {
      for (const handler of handlers.get(event.type) ?? []) handler(event)
    },
  }
}
