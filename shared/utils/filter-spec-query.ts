// The ONLY parser/serializer for FilterSpec. Used by the URL sync, the API client and the server,
// so the three can never disagree. Wire format matches what ASP.NET Core binds natively:
//   ?from=2026-11-22&to=2026-12-21&channels=noon&channels=salla&sort=createdAt:desc&page=2&pageSize=50
import type { IsoDate } from '../types/common'
import type { FilterSpec, SortSpec } from '../types/filter-spec'
import {
  CHANNELS, COLLECTIONS, COMPARE_MODES, CUSTOMER_SEGMENTS, GRANULARITIES, isOneOf, ORDER_STATUSES, PACK_TYPES,
  PAYMENT_METHODS, STOCK_STATUSES,
} from './enum-values'
import { addDays, isValidIsoDate } from './riyadh-time'

export const DEFAULT_PAGE_SIZE = 25
export const MAX_PAGE_SIZE = 100
export const DEFAULT_RANGE_DAYS = 30

/** A query object as produced by vue-router (`route.query`) or h3 (`getQuery`). */
export type RawQuery = Record<string, string | null | undefined | (string | null)[]>

export interface FilterSpecContext {
  /** "Today" for default ranges: the dataset's anchor date (Riyadh). */
  today: IsoDate
}

export interface ParseResult {
  spec: FilterSpec
  /** ProblemDetails-style validation errors, keyed by query parameter. Empty when valid. */
  errors: Record<string, string[]>
}

export function defaultFilterSpec(ctx: FilterSpecContext): FilterSpec {
  return {
    from: addDays(ctx.today, -(DEFAULT_RANGE_DAYS - 1)),
    to: ctx.today,
    compare: 'previousPeriod',
    channels: [],
    regions: [],
    collections: [],
    cities: [],
    statuses: [],
    paymentMethods: [],
    packTypes: [],
    segments: [],
    warehouses: [],
    stockStatuses: [],
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    sort: [],
  }
}

const ARRAY_KEYS = [
  'channels', 'regions', 'collections', 'cities', 'statuses', 'paymentMethods', 'packTypes', 'segments',
  'warehouses', 'stockStatuses',
] as const satisfies readonly (keyof FilterSpec)[]

type ArrayKey = (typeof ARRAY_KEYS)[number]

/** Every query key FilterSpec owns. Other keys (e.g. ?order= for a drawer) belong to the page. */
export const FILTER_SPEC_KEYS: readonly string[] = [
  'from', 'to', 'compare', ...ARRAY_KEYS, 'coupon', 'q', 'page', 'pageSize', 'sort', 'granularity',
]

/**
 * The GLOBAL part of FilterSpec: it follows the user from page to page (the filters store carries it
 * into links that don't set it). Each group is carried as a unit, so a range's from/to stay together.
 */
export const GLOBAL_FILTER_GROUPS: readonly (readonly string[])[] = [['from', 'to'], ['compare'], ['channels'], ['regions'], ['collections']]
export const GLOBAL_FILTER_KEYS: readonly string[] = GLOBAL_FILTER_GROUPS.flat()

const ENUM_ARRAYS: Partial<Record<ArrayKey, readonly string[]>> = {
  channels: CHANNELS,
  collections: COLLECTIONS,
  statuses: ORDER_STATUSES,
  paymentMethods: PAYMENT_METHODS,
  packTypes: PACK_TYPES,
  segments: CUSTOMER_SEGMENTS,
  stockStatuses: STOCK_STATUSES,
}

/** Free-form codes still have a shape: ISO region codes, slug-like ids. */
const CODE_PATTERNS: Partial<Record<ArrayKey, RegExp>> = {
  regions: /^SA-\d{2}$/,
  cities: /^[a-z0-9-]{2,40}$/,
  warehouses: /^[A-Z]{2,5}$/,
}

const SORT_FIELD = /^[a-zA-Z][a-zA-Z0-9.]{0,40}$/

function values(raw: RawQuery[string]): string[] {
  if (raw == null) return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter((v): v is string => typeof v === 'string' && v.length > 0)
}

function single(raw: RawQuery[string]): string | undefined {
  const list = values(raw)
  return list.length ? list[list.length - 1] : undefined
}

export function parseFilterSpec(query: RawQuery, ctx: FilterSpecContext): ParseResult {
  const spec = defaultFilterSpec(ctx)
  const errors: Record<string, string[]> = {}
  const fail = (key: string, message: string) => {
    ;(errors[key] ??= []).push(message)
  }

  // Dates: inclusive Riyadh-local range.
  for (const key of ['from', 'to'] as const) {
    const value = single(query[key])
    if (value === undefined) continue
    if (isValidIsoDate(value)) spec[key] = value
    else fail(key, `'${value}' is not a valid date (YYYY-MM-DD).`)
  }
  if (spec.from > spec.to) fail('from', `'from' (${spec.from}) must not be after 'to' (${spec.to}).`)

  const compare = single(query.compare)
  if (compare !== undefined) {
    if (isOneOf(COMPARE_MODES, compare)) spec.compare = compare
    else fail('compare', `'${compare}' is not one of: ${COMPARE_MODES.join(', ')}.`)
  }

  for (const key of ARRAY_KEYS) {
    const list = [...new Set(values(query[key]))]
    const allowed = ENUM_ARRAYS[key]
    const pattern = CODE_PATTERNS[key]
    const bad = list.filter(v => (allowed ? !allowed.includes(v) : pattern ? !pattern.test(v) : false))
    if (bad.length) fail(key, `Unknown value(s): ${bad.join(', ')}.`)
    ;(spec[key] as string[]) = list.filter(v => !bad.includes(v))
  }

  const coupon = single(query.coupon)?.trim().toUpperCase()
  if (coupon) {
    if (/^[A-Z0-9]{3,20}$/.test(coupon)) spec.coupon = coupon
    else fail('coupon', `'${coupon}' is not a valid coupon code.`)
  }

  const q = single(query.q)?.trim()
  if (q) spec.q = q.slice(0, 100)

  const page = single(query.page)
  if (page !== undefined) {
    const n = Number(page)
    if (Number.isInteger(n) && n >= 1) spec.page = n
    else fail('page', `'page' must be a whole number ≥ 1.`)
  }

  const pageSize = single(query.pageSize)
  if (pageSize !== undefined) {
    const n = Number(pageSize)
    if (Number.isInteger(n) && n >= 1 && n <= MAX_PAGE_SIZE) spec.pageSize = n
    else fail('pageSize', `'pageSize' must be a whole number between 1 and ${MAX_PAGE_SIZE}.`)
  }

  const sort: SortSpec[] = []
  for (const raw of values(query.sort)) {
    const [field, dir = 'asc', ...rest] = raw.split(':')
    if (!field || !SORT_FIELD.test(field) || (dir !== 'asc' && dir !== 'desc') || rest.length) {
      fail('sort', `'${raw}' must look like 'field' or 'field:asc|desc'.`)
      continue
    }
    if (!sort.some(s => s.field === field)) sort.push({ field, dir })
  }
  spec.sort = sort

  const granularity = single(query.granularity)
  if (granularity !== undefined) {
    if (isOneOf(GRANULARITIES, granularity)) spec.granularity = granularity
    else fail('granularity', `'${granularity}' is not one of: ${GRANULARITIES.join(', ')}.`)
  }

  return { spec, errors }
}

export interface SerializeOptions {
  /** Leave out values equal to the defaults (clean, shareable URLs). Default true. */
  omitDefaults?: boolean
}

/**
 * FilterSpec → query object (arrays become repeated keys). Keys are emitted in a fixed order so the
 * same spec always produces the same URL.
 */
export function serializeFilterSpec(
  spec: FilterSpec,
  ctx: FilterSpecContext,
  options: SerializeOptions = {},
): Record<string, string | string[]> {
  const omit = options.omitDefaults ?? true
  const defaults = defaultFilterSpec(ctx)
  const out: Record<string, string | string[]> = {}

  if (!omit || spec.from !== defaults.from || spec.to !== defaults.to) {
    out.from = spec.from
    out.to = spec.to
  }
  if (!omit || spec.compare !== defaults.compare) out.compare = spec.compare
  for (const key of ARRAY_KEYS) {
    const list = spec[key] as string[]
    if (list.length) out[key] = list.length === 1 ? list[0]! : [...list]
  }
  if (spec.coupon) out.coupon = spec.coupon
  if (spec.q) out.q = spec.q
  if (spec.sort.length) {
    const sorts = spec.sort.map(s => `${s.field}:${s.dir}`)
    out.sort = sorts.length === 1 ? sorts[0]! : sorts
  }
  if (spec.granularity) out.granularity = spec.granularity
  if (!omit || spec.page !== defaults.page) out.page = String(spec.page)
  if (!omit || spec.pageSize !== defaults.pageSize) out.pageSize = String(spec.pageSize)
  return out
}
