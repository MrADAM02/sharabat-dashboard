// GET /api/activity?limit= → ActivityItemDto[] (newest first; stock.low only with inventory.read)
import type { ActivityItemDto } from '#shared/types/realtime'

export default defineEventHandler((event): ActivityItemDto[] => {
  const session = requirePermission(event, 'dashboard.view')
  const limit = getIntParam(event, 'limit', { min: 1, max: 50, fallback: 20 })
  const inventory = session.permissions.includes('inventory.read')
  return redact(activityFeed(db, { limit, nowMs: Date.now(), inventory }), session.permissions)
})
