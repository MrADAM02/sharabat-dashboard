import { describe, expect, it } from 'vitest'
import { ROLE_IDS } from '#shared/utils/enum-values'
import { permissionsFor } from '#shared/utils/permissions'
import { toOrderListItem } from '../../server/utils/order-dto'
import { orderRowsJson } from '../../server/utils/order-json'
import { redact, rulesFor } from '../../server/utils/redact'
import { fixture } from './fixture'

describe('pre-serialized export rows', () => {
  it.each(ROLE_IDS)('equal redact(toOrderListItem()) byte for byte, for %s', (role) => {
    const { db } = fixture()
    const indexes = Int32Array.from([0, 1, 2, 500, 4321, db.orders.count - 1, ...Array.from({ length: 200 }, (_, k) => k * 89)])
    const expected = JSON.stringify(Array.from(indexes, i => redact(toOrderListItem(db, i), permissionsFor(role))))
    expect(orderRowsJson(db, indexes, rulesFor(permissionsFor(role)))).toBe(expected)
  })

  it('returns an empty array for no rows', () => {
    expect(orderRowsJson(fixture().db, new Int32Array(0), { finance: true, pii: true })).toBe('[]')
  })
})
