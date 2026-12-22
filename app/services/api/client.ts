// The ONE way the app talks to the API. Services call relative paths ('/orders'); the base URL comes
// from runtimeConfig.public.apiBase (Nitro mocks today, the ASP.NET Core API later).
// Errors are RFC 7807 ProblemDetails and surface as ApiError.
import type { ProblemDetails } from '#shared/types/common'
import type { FilterSpec } from '#shared/types/filter-spec'
import { serializeFilterSpec } from '#shared/utils/filter-spec-query'

let baseURL = '/api'
let onUnauthorized: (() => void) | undefined

/** Called once by app/plugins/api.ts: base URL, and what to do when a session has ended (401). */
export function configureApi(options: { baseURL: string, onUnauthorized?: () => void }) {
  baseURL = options.baseURL
  onUnauthorized = options.onUnauthorized
}

export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetails | null

  constructor(status: number, problem: ProblemDetails | null, message?: string) {
    super(problem?.detail ?? problem?.title ?? message ?? `Request failed (${status})`)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }
}

function isProblem(value: unknown): value is ProblemDetails {
  return !!value && typeof value === 'object' && 'status' in value && 'title' in value
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const e = error as { status?: number, statusCode?: number, data?: unknown, message?: string }
  const status = e?.status ?? e?.statusCode ?? 0
  return new ApiError(status, isProblem(e?.data) ? e.data : null, e?.message)
}

export function isAbortError(error: unknown): boolean {
  return (error as { name?: string })?.name === 'AbortError'
    || (error as { cause?: { name?: string } })?.cause?.name === 'AbortError'
}

/** Demo role (the sharabat_role cookie set at login). The future API uses real authentication instead. */
function demoRole(): string | undefined {
  if (typeof document === 'undefined') return undefined
  return /(?:^|; )sharabat_role=([^;]+)/.exec(document.cookie)?.[1]
}

export type Query = Record<string, string | number | (string | number)[] | undefined>

export interface ApiRequest {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Query
  body?: Record<string, unknown>
  signal?: AbortSignal
}

export async function apiFetch<T>(path: string, request: ApiRequest = {}): Promise<T> {
  const role = demoRole()
  try {
    return await $fetch<T>(path, {
      baseURL,
      method: request.method ?? 'GET',
      query: request.query,
      body: request.body,
      signal: request.signal,
      headers: {
        // The app's locale (not the browser's), so the server can sort by localized names.
        'Accept-Language': typeof document === 'undefined' ? 'ar' : document.documentElement.lang || 'ar',
        ...(role ? { 'X-Demo-Role': role } : {}),
      },
    })
  }
  catch (error) {
    if (isAbortError(error)) throw error
    const apiError = toApiError(error)
    // A 401 outside the auth endpoints means the session is gone: let the app send the user to sign in.
    if (apiError.status === 401 && !path.startsWith('/auth/')) onUnauthorized?.()
    throw apiError
  }
}

/** FilterSpec → query params. Explicit (no omitted defaults), so the server never has to guess. */
export function specQuery(spec: FilterSpec, omit: (keyof FilterSpec)[] = []): Query {
  const query = serializeFilterSpec(spec, { today: spec.to }, { omitDefaults: false })
  return Object.fromEntries(Object.entries(query).filter(([key]) => !omit.includes(key as keyof FilterSpec)))
}
