import { describe, expect, it } from 'vitest'
import type { FilterSpec } from '#shared/types/filter-spec'
import { defaultFilterSpec, MAX_PAGE_SIZE, parseFilterSpec, serializeFilterSpec } from '#shared/utils/filter-spec-query'

const ctx = { today: '2026-12-20' }

/** What a URL / HTTP query looks like after the browser or h3 parses it. */
function toQuery(params: Record<string, string | string[]>): Record<string, string | string[]> {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) for (const item of [v].flat()) search.append(k, item)
  const out: Record<string, string | string[]> = {}
  for (const [k, v] of search) out[k] = k in out ? [out[k]!].flat().concat(v) : v
  return out
}

const full: FilterSpec = {
  ...defaultFilterSpec(ctx),
  from: '2026-11-01',
  to: '2026-11-30',
  compare: 'previousYear',
  channels: ['noon', 'salla'],
  regions: ['SA-01'],
  collections: ['kids'],
  cities: ['riyadh', 'jeddah'],
  statuses: ['shipped'],
  paymentMethods: ['cod', 'tabby'],
  packTypes: ['giftBox'],
  segments: ['vip'],
  warehouses: ['RUH'],
  stockStatuses: ['low', 'out'],
  coupon: 'WHITEFRIDAY26',
  q: 'نورة',
  page: 3,
  pageSize: 50,
  sort: [{ field: 'total', dir: 'desc' }, { field: 'createdAt', dir: 'asc' }],
  granularity: 'week',
}

describe('filter-spec-query', () => {
  it('round-trips spec → query → spec', () => {
    const query = toQuery(serializeFilterSpec(full, ctx))
    const { spec, errors } = parseFilterSpec(query, ctx)
    expect(errors).toEqual({})
    expect(spec).toEqual(full)
  })

  it('round-trips query → spec → query identically', () => {
    const query = toQuery(serializeFilterSpec(full, ctx))
    expect(toQuery(serializeFilterSpec(parseFilterSpec(query, ctx).spec, ctx))).toEqual(query)
  })

  it('serializes arrays as repeated keys and sort as field:dir', () => {
    const q = serializeFilterSpec(full, ctx)
    expect(q.channels).toEqual(['noon', 'salla'])
    expect(q.regions).toBe('SA-01')
    expect(q.sort).toEqual(['total:desc', 'createdAt:asc'])
    const search = new URLSearchParams()
    for (const [k, v] of Object.entries(q)) for (const item of [v].flat()) search.append(k, item)
    expect(search.toString()).toContain('channels=noon&channels=salla')
  })

  it('omits defaults, so the default view has a clean URL', () => {
    expect(serializeFilterSpec(defaultFilterSpec(ctx), ctx)).toEqual({})
    expect(parseFilterSpec({}, ctx).spec).toEqual(defaultFilterSpec(ctx))
    expect(defaultFilterSpec(ctx)).toMatchObject({ from: '2026-11-21', to: '2026-12-20', page: 1, pageSize: 25 })
  })

  it('reports every invalid parameter, ProblemDetails style', () => {
    const { errors, spec } = parseFilterSpec({
      from: '2026-02-30', channels: ['noon', 'tiktok'], page: '0', pageSize: String(MAX_PAGE_SIZE + 1),
      sort: 'total:sideways', compare: 'lastWeek', regions: 'Riyadh', coupon: 'x!',
    }, ctx)
    expect(Object.keys(errors).sort()).toEqual(['channels', 'compare', 'coupon', 'from', 'page', 'pageSize', 'regions', 'sort'])
    expect(spec.channels).toEqual(['noon'])
  })

  it('rejects a reversed range', () => {
    expect(parseFilterSpec({ from: '2026-12-10', to: '2026-12-01' }, ctx).errors.from).toBeDefined()
  })

  it('normalizes: dedupes values and sorts, uppercases coupons, trims search', () => {
    const { spec } = parseFilterSpec({ channels: ['noon', 'noon'], sort: ['total', 'total:desc'], coupon: ' welcome10 ', q: '  sara ' }, ctx)
    expect(spec.channels).toEqual(['noon'])
    expect(spec.sort).toEqual([{ field: 'total', dir: 'asc' }])
    expect(spec.coupon).toBe('WELCOME10')
    expect(spec.q).toBe('sara')
  })

  it('ignores unknown keys (e.g. ?order= for the drawer)', () => {
    expect(parseFilterSpec({ order: '104233' }, ctx).errors).toEqual({})
  })
})
