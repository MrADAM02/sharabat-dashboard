// Shared primitives of the API contract (see docs/PLAN.md "Mock API contract").

/** Reference data carries both languages; the UI picks one. */
export interface LocalizedText { ar: string, en: string }
/** UTC instant, e.g. "2026-12-22T09:15:00Z". */
export type IsoDateTime = string
/** Riyadh-local calendar date, e.g. "2026-12-22". */
export type IsoDate = string
/** SAR, VAT-inclusive, 2 decimal places. */
export type Money = number

export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

/** RFC 7807, as returned by ASP.NET Core. */
export interface ProblemDetails {
  type: string
  title: string
  status: number
  detail?: string
  traceId?: string
  errors?: Record<string, string[]>
}
