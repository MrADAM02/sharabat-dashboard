import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { generate } from '../../scripts/seed/generate'
import { hydrate } from '../../server/utils/hydrate'
import { ANCHOR, fixture } from './fixture'

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

describe('seed', () => {
  it('is deterministic: same seed and anchor → identical data', () => {
    expect(hash(generate({ anchorDate: ANCHOR }))).toBe(hash(fixture().data))
  })

  it('changes with the anchor date', () => {
    expect(hash(generate({ anchorDate: '2026-12-21' }))).not.toBe(hash(fixture().data))
  })

  it('covers 18 months ending on the anchor, in Riyadh time', () => {
    const { meta } = fixture().data
    expect(meta.firstDate).toBe('2025-06-21')
    expect(meta.anchorDate).toBe(ANCHOR)
    expect(meta.generatedAt).toBe('2026-12-20T20:59:59Z')
  })

  it('holds no orders after the cutoff (a build on the anchor day)', () => {
    // Regression: built during the anchor day, the data used to include orders later that day.
    const cutoffMs = Date.parse(`${ANCHOR}T09:30:00Z`) // 12:30 Riyadh
    const cut = generate({ anchorDate: ANCHOR, cutoffMs })
    const full = fixture().data
    expect(cut.meta.endMs).toBe(cutoffMs)
    expect(cut.meta.generatedAt).toBe(`${ANCHOR}T09:30:00Z`)
    const db = hydrate(cut)
    expect(db.orders.createdMs[db.orders.count - 1]).toBeLessThanOrEqual(cutoffMs)
    // Only the anchor day's afternoon and evening are missing; everything before is the same.
    expect(cut.orders.dt.length).toBeLessThan(full.orders.dt.length)
    expect(cut.orders.dt.length).toBeGreaterThan(full.orders.dt.length - 120)
    expect(cut.orders.dt).toEqual(full.orders.dt.slice(0, cut.orders.dt.length))
  })

  it('has the planned volume and stays within the gzip budget', () => {
    const { data } = fixture()
    expect(data.orders.dt.length).toBeGreaterThan(16_000)
    expect(data.orders.dt.length).toBeLessThan(20_000)
    expect(data.skus.length).toBeGreaterThanOrEqual(80)
    expect(data.inventory.length).toBe(data.skus.length * 3)
    expect(gzipSync(JSON.stringify(data)).length).toBeLessThan(1.5 * 1024 * 1024)
  })

  it('produces valid SKU barcodes (EAN-13, Saudi 628 prefix)', () => {
    for (const sku of fixture().data.skus) {
      const code = sku[6]
      expect(code).toMatch(/^628\d{10}$/)
      const sum = [...code.slice(0, 12)].reduce((s, ch, i) => s + Number(ch) * (i % 2 ? 3 : 1), 0)
      expect(Number(code[12])).toBe((10 - (sum % 10)) % 10)
    }
  })
})
