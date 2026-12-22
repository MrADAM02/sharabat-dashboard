// GET /api/products → PagedResult<ProductListItemDto> (sales over the range; margin with finance.view)
import type { PagedResult } from '#shared/types/common'
import type { ProductListItemDto } from '#shared/types/dto/products'

export default defineEventHandler((event): PagedResult<ProductListItemDto> => {
  const session = requirePermission(event, 'products.read')
  const spec = getFilterSpec(event)
  assertSort(spec.sort, PRODUCT_SORT_FIELDS, 'products')
  return redact(productList(db, spec, requestLanguage(event)), session.permissions)
})
