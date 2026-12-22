import { describe, expect, it } from 'vitest'
import { permissionsFor } from '#shared/utils/permissions'
import { toOrderDetail, toOrderListItem } from '../../server/utils/order-dto'
import { FINANCE_KEYS, MASK, redact } from '../../server/utils/redact'
import { fixture } from './fixture'

function keysDeep(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach(v => keysDeep(v, out))
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.add(k)
      keysDeep(v, out)
    }
  }
  return out
}

describe('redact', () => {
  const { db } = fixture()
  const detail = toOrderDetail(db, 1234)
  const list = [toOrderListItem(db, 1), toOrderListItem(db, 2)]

  it('leaves everything for admin', () => {
    expect(redact(detail, permissionsFor('admin'))).toBe(detail)
  })

  it('strips cost, margin and profit for marketing, at any depth', () => {
    const keys = keysDeep(redact({ detail, list }, permissionsFor('marketing')))
    for (const k of FINANCE_KEYS) expect(keys.has(k)).toBe(false)
    expect(keys.has('total')).toBe(true)
  })

  it('masks phone and address and drops e-mail without customers.pii', () => {
    const out = redact({ ...detail, email: 'x@example.com' }, permissionsFor('storeManager'))
    expect(out.customerPhone).toMatch(/^05X XXX \d{4}$/)
    expect(out.customerPhone.slice(-4)).toBe(detail.customerPhone.slice(-4))
    expect(out.shippingAddress.line1).toBe(MASK)
    expect(out.shippingAddress.district).toBe(detail.shippingAddress.district)
    expect('email' in out).toBe(false)
    expect(out.costTotal).toBe(detail.costTotal) // storeManager has finance.view
  })

  it('support sees customer contact details but no finance fields', () => {
    const out = redact(detail, permissionsFor('support'))
    expect(out.customerPhone).toBe(detail.customerPhone)
    expect(out.shippingAddress.line1).toBe(detail.shippingAddress.line1)
    expect(out.grossProfit).toBeUndefined()
    expect(out.items.every(it => !('unitCost' in it))).toBe(true)
  })

  it('does not mutate its input', () => {
    redact(detail, permissionsFor('marketing'))
    expect(detail.costTotal).toBeTypeOf('number')
  })
})
