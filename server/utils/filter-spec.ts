// getFilterSpec(event): the server side of shared/utils/filter-spec-query.ts (the only parser).
// "Today" for default ranges is the dataset's anchor date, the same context the client uses.
import type { H3Event } from 'h3'
import type { FilterSpec } from '#shared/types/filter-spec'
import { parseFilterSpec, type RawQuery } from '#shared/utils/filter-spec-query'
import { db } from './db'

export function filterSpecContext() {
  return { today: db.meta.anchorDate }
}

/** Parsed FilterSpec, or a 400 validation ProblemDetails listing every bad parameter. */
export function getFilterSpec(event: H3Event): FilterSpec {
  const { spec, errors } = parseFilterSpec(getQuery(event) as RawQuery, filterSpecContext())
  if (Object.keys(errors).length) throw validationProblem(errors)
  return spec
}
