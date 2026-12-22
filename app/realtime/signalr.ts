// Placeholder for the real transport, once the ASP.NET Core hub exists. Not wired up and not
// bundled: the import below stays in this comment until @microsoft/signalr is added (it is ~40 KB
// gzipped, so it must load through a dynamic import, never statically).
//
//   import type { RealtimeTransport } from './transport'
//
//   export async function createSignalRTransport(hubUrl: string, role: () => string): Promise<RealtimeTransport> {
//     const signalR = await import('@microsoft/signalr')
//     const connection = new signalR.HubConnectionBuilder()
//       .withUrl(hubUrl, { headers: { 'X-Demo-Role': role() } })   // or accessTokenFactory with real auth
//       .withAutomaticReconnect()
//       .build()
//     return {
//       start: () => connection.start(),
//       stop: () => connection.stop(),
//       on: (type, handler) => connection.on(type, handler),     // hub methods are named after the events
//       off: (type, handler) => connection.off(type, handler),
//     }
//   }
//
// The hub must send each event as one argument with the RealtimeEvent shape (shared/types/realtime.ts)
// and filter by permission server-side (stock.low only to inventory.read; redacted fields as in REST).
// To switch, return this transport from createDefaultTransport() in app/stores/realtime.ts.
export {}
