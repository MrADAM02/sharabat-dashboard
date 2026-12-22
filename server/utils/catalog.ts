// Products and inventory queries. Pure (no h3), unit-tested in tests/unit/catalog.test.ts.
// The catalogue is small (19 products, 267 stock rows), so plain array filters and sorts are cheap.
// Sales figures (units, revenue) cover the spec's range and order filters, line level.
import type { PagedResult } from '#shared/types/common'
import type { InventoryRowDto, ProductDetailDto, ProductListItemDto, SkuDto } from '#shared/types/dto/products'
import type { StockStatus } from '#shared/types/enums'
import type { FilterSpec, SortSpec } from '#shared/types/filter-spec'
import { DEFAULT_INVENTORY_SORT, DEFAULT_PRODUCT_SORT } from '#shared/utils/default-sort'
import { halalasToSar, vatIncluded } from '#shared/utils/money'
import type { Db } from './hydrate'
import { productSeries, salesByProduct } from './analytics'
import { inventoryRows } from './inventory'

export type Language = 'ar' | 'en'

export const PRODUCT_SORT_FIELDS = ['name', 'collection', 'priceFrom', 'skuCount', 'totalOnHand', 'stockStatus', 'unitsSold', 'revenue', 'grossMarginPct'] as const
export const INVENTORY_SORT_FIELDS = ['skuCode', 'productName', 'warehouse', 'onHand', 'reserved', 'available', 'reorderLevel', 'daysOfCover', 'status'] as const

const STATUS_RANK: Record<StockStatus, number> = { ok: 0, low: 1, out: 2 }
const collators = { ar: new Intl.Collator('ar'), en: new Intl.Collator('en') }

/** Compares two values; nulls sort last in either direction. */
function compareValues(a: string | number | null, b: string | number | null, lang: Language): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
  return typeof a === 'string' ? collators[lang].compare(a, b as string) : a - (b as number)
}

function sortBy<T>(items: T[], sort: readonly SortSpec[], value: (item: T, field: string) => string | number | null, lang: Language): T[] {
  return [...items].sort((x, y) => {
    for (const s of sort) {
      const a = value(x, s.field)
      const b = value(y, s.field)
      if (a === null || b === null) {
        const d = compareValues(a, b, lang)
        if (d) return d // nulls last, regardless of direction
        continue
      }
      const d = compareValues(a, b, lang)
      if (d) return s.dir === 'asc' ? d : -d
    }
    return 0
  })
}

export function pageOf<T>(items: T[], page: number, pageSize: number): PagedResult<T> {
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), page, pageSize, totalCount: items.length, totalPages: Math.ceil(items.length / pageSize) }
}

function matchesText(q: string | undefined, ...values: string[]): boolean {
  if (!q) return true
  const needle = q.toLowerCase()
  return values.some(v => v.toLowerCase().includes(needle))
}

// ------------------------------------------------------------------ products

/** Stock status of a product: out when every row is out, low when any row needs reordering. */
function productStock(rows: InventoryRowDto[]): { onHand: number, status: StockStatus } {
  const onHand = rows.reduce((s, r) => s + r.onHand, 0)
  const status: StockStatus = rows.length && rows.every(r => r.status === 'out') ? 'out' : rows.some(r => r.status !== 'ok') ? 'low' : 'ok'
  return { onHand, status }
}

type ProductStatic = Omit<ProductListItemDto, 'unitsSold' | 'revenue'>
const statics = new WeakMap<Db, ProductStatic[]>()

/** The parts of a product's list item that don't depend on the spec. Built once per db. */
function productStatics(db: Db): ProductStatic[] {
  let items = statics.get(db)
  if (items) return items
  const inventory = inventoryRows(db)
  items = db.products.map((p, k) => {
    const skus = db.skus.filter(s => s.product === k)
    const stock = productStock(inventory.filter(r => r.productId === p.id))
    // List-price margin over the product's SKUs (stable, unlike a margin from a few sales).
    let net = 0
    let cost = 0
    for (const s of skus) {
      net += s.price - vatIncluded(s.price)
      cost += s.cost
    }
    return {
      id: p.id,
      name: p.name,
      collection: p.collection,
      colorway: p.colorway,
      colorHex: p.colorHex,
      status: p.status,
      skuCount: skus.length,
      priceFrom: halalasToSar(Math.min(...skus.map(s => s.price))),
      totalOnHand: stock.onHand,
      stockStatus: stock.status,
      grossMarginPct: net ? Math.round(((net - cost) / net) * 1000) / 10 : 0,
    }
  })
  statics.set(db, items)
  return items
}

/** Every product's list item for the spec (unfiltered, unsorted). Finance fields are included: redact. */
export function productItems(db: Db, spec: FilterSpec): ProductListItemDto[] {
  const sales = salesByProduct(db, spec)
  return productStatics(db).map((item, k) => ({ ...item, unitsSold: sales.units[k]!, revenue: halalasToSar(sales.revenue[k]!) }))
}

export function productList(db: Db, spec: FilterSpec, lang: Language): PagedResult<ProductListItemDto> {
  const packOf = new Set(spec.packTypes)
  const items = productItems(db, spec).filter((p, k) =>
    (!spec.collections.length || spec.collections.includes(p.collection))
    && (!spec.packTypes.length || db.skus.some(s => s.product === k && packOf.has(s.pack)))
    && (!spec.stockStatuses.length || spec.stockStatuses.includes(p.stockStatus))
    && matchesText(spec.q, p.id, p.name.ar, p.name.en, p.colorway.ar, p.colorway.en))
  const sorted = sortBy(items, spec.sort.length ? spec.sort : DEFAULT_PRODUCT_SORT, (p, field) => {
    switch (field) {
      case 'name': return `${p.name[lang]} ${p.colorway[lang]}`
      case 'stockStatus': return STATUS_RANK[p.stockStatus]
      case 'collection': return p.collection
      default: return p[field as 'priceFrom' | 'skuCount' | 'totalOnHand' | 'unitsSold' | 'revenue' | 'grossMarginPct'] ?? null
    }
  }, lang)
  return pageOf(sorted, spec.page, spec.pageSize)
}

export function productIndexFromId(db: Db, id: string): number {
  return db.products.findIndex(p => p.id === id)
}

export function productDetail(db: Db, spec: FilterSpec, index: number): ProductDetailDto {
  const p = db.products[index]!
  // One pass over this product's lines: the series, and its totals for the header numbers.
  const sales = productSeries(db, spec, index)
  const item: ProductListItemDto = { ...productStatics(db)[index]!, unitsSold: sales.units, revenue: sales.revenue }
  const skus: SkuDto[] = db.skus
    .filter(s => s.product === index)
    .map(s => ({ id: s.code, code: s.code, productId: p.id, size: s.size, packType: s.pack, price: halalasToSar(s.price), barcode: s.barcode, cost: halalasToSar(s.cost) }))
  return { ...item, description: p.description, skus, salesSeries: sales.points }
}

// ------------------------------------------------------------------ inventory

export function inventoryList(db: Db, spec: FilterSpec, lang: Language): PagedResult<InventoryRowDto> {
  const collectionOf = new Map(db.products.map(p => [p.id, p.collection]))
  const warehouseOrder = new Map(db.reference.warehouses.map((w, i) => [w.id, i]))
  const rows = inventoryRows(db).filter(r =>
    (!spec.warehouses.length || spec.warehouses.includes(r.warehouseId))
    && (!spec.stockStatuses.length || spec.stockStatuses.includes(r.status))
    && (!spec.collections.length || spec.collections.includes(collectionOf.get(r.productId)!))
    && (!spec.packTypes.length || spec.packTypes.includes(r.packType))
    && matchesText(spec.q, r.skuCode, r.productId, r.productName.ar, r.productName.en))
  const sorted = sortBy(rows, [...(spec.sort.length ? spec.sort : DEFAULT_INVENTORY_SORT), { field: 'skuCode', dir: 'asc' }, { field: 'warehouse', dir: 'asc' }], (r, field) => {
    switch (field) {
      case 'productName': return r.productName[lang]
      case 'warehouse': return warehouseOrder.get(r.warehouseId) ?? 0
      case 'status': return STATUS_RANK[r.status]
      default: return r[field as 'skuCode' | 'onHand' | 'reserved' | 'available' | 'reorderLevel' | 'daysOfCover']
    }
  }, lang)
  return pageOf(sorted, spec.page, spec.pageSize)
}

/** Low and out-of-stock rows, most urgent first. */
export function inventoryAlerts(db: Db): InventoryRowDto[] {
  return sortBy(inventoryRows(db).filter(r => r.status !== 'ok'), DEFAULT_INVENTORY_SORT, (r, field) =>
    field === 'status' ? STATUS_RANK[r.status] : r.daysOfCover, 'en')
}
