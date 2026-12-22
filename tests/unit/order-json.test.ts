import { describe, expect, it } from 'vitest'
import { ROLE_IDS } from '#shared/utils/enum-values'
import { permissionsFor } from '#shared/utils/permissions'
import { toOrderListItem } from '../../server/utils/order-dto'
import { orderRowsJson } from '../../server/utils/order-json'
import { redact, rulesFor } from '../../server/utils/redact'
import { fixture } from './fixture'

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

describe('pre-encoded export rows', () => {
  it.each(ROLE_IDS)('equal redact(toOrderListItem()) byte for byte, for %s', (role) => {
    const { db } = fixture()
    const indexes = Int32Array.from([0, 1, 2, 500, 4321, db.orders.count - 1, ...Array.from({ length: 200 }, (_, k) => k * 89)])
    const expected = JSON.stringify(Array.from(indexes, i => redact(toOrderListItem(db, i), permissionsFor(role))))
    const bytes = orderRowsJson(db, indexes, rulesFor(permissionsFor(role)))
    expect(decode(bytes)).toBe(expected)
    expect(bytes.length).toBe(new TextEncoder().encode(expected).length)
  })

  it('returns an empty array for no rows', () => {
    expect(decode(orderRowsJson(fixture().db, new Int32Array(0), { finance: true, pii: true }))).toBe('[]')
  })

  it('handles a single row', () => {
    const { db } = fixture()
    expect(JSON.parse(decode(orderRowsJson(db, Int32Array.of(7), { finance: false, pii: true })))).toHaveLength(1)
  })
})
