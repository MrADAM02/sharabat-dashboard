// GET /api/inventory/alerts → InventoryRowDto[] (low and out of stock, most urgent first)
import type { InventoryRowDto } from '#shared/types/dto/products'

export default defineEventHandler((event): InventoryRowDto[] => {
  const session = requirePermission(event, 'inventory.read')
  return redact(inventoryAlerts(db), session.permissions)
})
