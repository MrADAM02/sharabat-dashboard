// Inventory rows (SKU × warehouse) as InventoryRowDto. Pure (no h3). Built once per db (267 rows) and
// cached; callers redact (inventoryValue is a finance field).
import type { InventoryRowDto } from '#shared/types/dto/products'
import type { StockStatus } from '#shared/types/enums'
import { halalasToSar } from '#shared/utils/money'
import { isoDateToDay } from '#shared/utils/riyadh-time'
import type { Db } from './hydrate'
import { lowerBound } from './orders-query'

/** Days of sales used for velocity (days of cover). */
export const VELOCITY_DAYS = 30

const cache = new WeakMap<Db, InventoryRowDto[]>()

export function stockStatusOf(available: number, reorderLevel: number): StockStatus {
  return available <= 0 ? 'out' : available <= reorderLevel ? 'low' : 'ok'
}

/** Units sold per SKU per day over the last VELOCITY_DAYS days of the dataset. */
function skuVelocity(db: Db): Float64Array {
  const o = db.orders
  const units = new Float64Array(db.skus.length)
  const end = isoDateToDay(db.meta.anchorDate) + 1
  for (let i = lowerBound(o.day, end - VELOCITY_DAYS); i < o.count && o.day[i]! < end; i++) {
    for (let l = o.itemStart[i]!; l < o.itemStart[i + 1]!; l++) units[o.itemSku[l]!]! += o.itemQty[l]!
  }
  return units.map(u => u / VELOCITY_DAYS)
}

export function inventoryRows(db: Db): InventoryRowDto[] {
  let rows = cache.get(db)
  if (!rows) {
    const velocity = skuVelocity(db)
    const shares = db.reference.warehouseShares
    rows = db.inventory.map(([s, w, onHand, reserved, reorderLevel, reorderQty]) => {
      const sku = db.skus[s]!
      const product = db.products[sku.product]!
      const available = onHand - reserved
      const perDay = velocity[s]! * (shares[w] ?? 0)
      return {
        skuId: sku.code,
        skuCode: sku.code,
        productId: product.id,
        productName: product.name,
        size: sku.size,
        packType: sku.pack,
        warehouseId: db.reference.warehouses[w]!.id,
        onHand,
        reserved,
        available,
        reorderLevel,
        reorderQty,
        status: stockStatusOf(available, reorderLevel),
        daysOfCover: perDay > 0 ? Math.floor(Math.max(0, available) / perDay) : null,
        inventoryValue: halalasToSar(onHand * sku.cost),
      }
    })
    cache.set(db, rows)
  }
  return rows
}
