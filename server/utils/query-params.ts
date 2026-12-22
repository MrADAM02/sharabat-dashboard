// Endpoint-specific query parameters (metric, by, splitBy, limit). FilterSpec itself is parsed only by
// shared/utils/filter-spec-query.ts (getFilterSpec); these are the few extras some endpoints take.
// Bad values become 400 validation ProblemDetails, like FilterSpec errors.
import type { H3Event } from 'h3'

function lastValue(event: H3Event, name: string): string | undefined {
  const raw = getQuery(event)[name]
  const value = Array.isArray(raw) ? raw[raw.length - 1] : raw
  return typeof value === 'string' && value.length ? value : undefined
}

export function getEnumParam<T extends string>(event: H3Event, name: string, values: readonly T[], fallback: T): T
export function getEnumParam<T extends string>(event: H3Event, name: string, values: readonly T[]): T | undefined
export function getEnumParam<T extends string>(event: H3Event, name: string, values: readonly T[], fallback?: T): T | undefined {
  const value = lastValue(event, name)
  if (value === undefined) return fallback
  if (!(values as readonly string[]).includes(value)) {
    throw validationProblem({ [name]: [`'${value}' is not one of: ${values.join(', ')}.`] })
  }
  return value as T
}

export function getIntParam(event: H3Event, name: string, options: { min: number, max: number, fallback: number }): number {
  const value = lastValue(event, name)
  if (value === undefined) return options.fallback
  const n = Number(value)
  if (!Number.isInteger(n) || n < options.min || n > options.max) {
    throw validationProblem({ [name]: [`'${name}' must be a whole number between ${options.min} and ${options.max}.`] })
  }
  return n
}
