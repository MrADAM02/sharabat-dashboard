// Order amounts, shared by the seed (to pick valid coupons) and the server (to derive amounts).
// All values in halalas. Prices are VAT-inclusive, so VAT is the share contained in the total.
import { vatIncluded } from '../../shared/utils/money'
import type { EncodedCoupon } from './format'

export interface OrderAmounts {
  subtotal: number
  discount: number
  shipping: number
  total: number
  vat: number
}

export function couponApplies(coupon: EncodedCoupon, subtotal: number): boolean {
  return subtotal >= coupon.minSubtotal
}

export function couponDiscount(coupon: EncodedCoupon | undefined, subtotal: number): number {
  if (!coupon || !couponApplies(coupon, subtotal)) return 0
  const raw = coupon.discountType === 'percent' ? Math.round((subtotal * coupon.discountValue) / 100) : coupon.discountValue
  return Math.min(raw, subtotal)
}

export function orderAmounts(
  subtotal: number,
  coupon: EncodedCoupon | undefined,
  shippingRule: { freeShippingFrom: number, shippingFee: number },
): OrderAmounts {
  const discount = couponDiscount(coupon, subtotal)
  const goods = subtotal - discount
  const shipping = goods >= shippingRule.freeShippingFrom ? 0 : shippingRule.shippingFee
  const total = goods + shipping
  return { subtotal, discount, shipping, total, vat: vatIncluded(total) }
}
