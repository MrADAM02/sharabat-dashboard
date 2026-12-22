import type { LocalizedText, Money } from '../common'
import type { CollectionCode, PackType, SizeCode, StockStatus } from '../enums'
import type { SeriesPoint } from './analytics'

export interface ProductListItemDto {
  id: string
  name: LocalizedText
  collection: CollectionCode
  colorway: LocalizedText
  colorHex: string
  status: 'active' | 'archived'
  skuCount: number
  priceFrom: Money
  totalOnHand: number
  stockStatus: StockStatus
  unitsSold: number
  revenue: Money
  grossMarginPct?: number // finance.view only
}

export interface SkuDto {
  id: string
  code: string
  productId: string
  size: SizeCode
  packType: PackType
  price: Money
  barcode: string
  cost?: Money // finance.view only
}

export interface ProductDetailDto extends ProductListItemDto {
  description: LocalizedText
  skus: SkuDto[]
  salesSeries: SeriesPoint[]
}

export interface InventoryRowDto {
  skuId: string
  skuCode: string
  productId: string
  productName: LocalizedText
  size: SizeCode
  packType: PackType
  warehouseId: string
  onHand: number
  reserved: number
  available: number
  reorderLevel: number
  reorderQty: number
  status: StockStatus
  daysOfCover: number | null
  inventoryValue?: Money // finance.view only
}
