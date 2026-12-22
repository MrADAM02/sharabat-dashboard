import { describe, expect, it } from 'vitest'
import { defaultFilterSpec } from '#shared/utils/filter-spec-query'
import { permissionsFor } from '#shared/utils/permissions'
import { kpiSummary } from '../../server/utils/analytics'
import { inventoryAlerts, inventoryList, productDetail, productList } from '../../server/utils/catalog'
import { customerDetail, customerList } from '../../server/utils/customers'
import { toOrderDetail, toOrderListItem } from '../../server/utils/order-dto'
import { FINANCE_KEYS, MASK, redact } from '../../server/utils/redact'
import { ANCHOR, fixture } from './fixture'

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

describe('redact: every M3–M4 payload, per role', () => {
  const { db } = fixture()
  const spec = { ...defaultFilterSpec({ today: ANCHOR }), pageSize: 100 }
  // What the routes return before redaction (finance and PII fields included).
  const payloads = {
    kpis: kpiSummary(db, spec, true), // true = include gross margin (the route passes finance.view)
    products: productList(db, spec, 'en'),
    product: productDetail(db, spec, 0),
    inventory: inventoryList(db, spec, 'en'),
    alerts: inventoryAlerts(db),
    customers: customerList(db, spec),
    customer: customerDetail(db, 0),
  }

  it('marketing gets no cost, margin or profit field anywhere', () => {
    const keys = keysDeep(redact(payloads, permissionsFor('marketing')))
    for (const k of FINANCE_KEYS) expect(keys.has(k), k).toBe(false)
    expect(keys.has('revenue')).toBe(true)
  })

  it('store manager keeps finance fields but gets no customer e-mail', () => {
    const keys = keysDeep(redact(payloads, permissionsFor('storeManager')))
    for (const k of ['grossProfit', 'grossMarginPct', 'inventoryValue', 'cost', 'grossMargin']) expect(keys.has(k), k).toBe(true)
    expect(keys.has('email')).toBe(false)
  })

  it('only roles with customers.pii see unmasked phones', () => {
    const phone = (role: 'support' | 'marketing') => redact(payloads, permissionsFor(role)).customer.phone
    expect(phone('support')).toBe(payloads.customer.phone)
    expect(phone('marketing')).not.toBe(payloads.customer.phone)
    expect(phone('marketing')).toMatch(/^05X XXX \d{4}$/)
  })
})
