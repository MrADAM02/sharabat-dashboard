// GET /api/inventory → PagedResult<InventoryRowDto> (SKU × warehouse; inventoryValue with finance.view)
import type { PagedResult } from '#shared/types/common'
import type { InventoryRowDto } from '#shared/types/dto/products'

export default defineEventHandler((event): PagedResult<InventoryRowDto> => {
  const session = requirePermission(event, 'inventory.read')
  const spec = getFilterSpec(event)
  assertSort(spec.sort, INVENTORY_SORT_FIELDS, 'inventory')
  return redact(inventoryList(db, spec, requestLanguage(event)), session.permissions)
})
