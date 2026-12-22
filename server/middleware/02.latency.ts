// Artificial network latency for /api so loading states are visible. Wall-clock only: waiting on a
// timer uses no Worker CPU. NUXT_MOCK_LATENCY_MAX=0 turns it off (tests).
export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/')) return
  const { mockLatencyMin, mockLatencyMax } = useRuntimeConfig(event)
  const max = Number(mockLatencyMax)
  if (!(max > 0)) return
  const min = Math.min(Number(mockLatencyMin) || 0, max)
  await new Promise(resolve => setTimeout(resolve, min + Math.random() * (max - min)))
})
