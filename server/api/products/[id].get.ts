// GET /api/products/{id} → ProductDetailDto (SKUs, and revenue per bucket over the range)
import type { ProductDetailDto } from '#shared/types/dto/products'

export default defineEventHandler((event): ProductDetailDto => {
  const session = requirePermission(event, 'products.read')
  const spec = getFilterSpec(event)
  const id = getRouterParam(event, 'id') ?? ''
  const index = productIndexFromId(db, id)
  if (index < 0) throw problem(404, `Product '${id}' was not found.`)
  return redact(productDetail(db, spec, index), session.permissions)
})
