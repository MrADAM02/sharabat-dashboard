// RFC 7807 ProblemDetails, shaped like ASP.NET Core's. Server code throws ONLY through these helpers;
// server/error.ts turns them into `application/problem+json` responses.
import type { ProblemDetails } from '#shared/types/common'

const TITLES: Record<number, string> = {
  400: 'One or more validation errors occurred.',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  500: 'An error occurred while processing your request.',
}

/** Same type URIs ASP.NET Core uses (RFC 9110 sections). */
const TYPES: Record<number, string> = {
  400: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
  401: 'https://tools.ietf.org/html/rfc9110#section-15.5.2',
  403: 'https://tools.ietf.org/html/rfc9110#section-15.5.4',
  404: 'https://tools.ietf.org/html/rfc9110#section-15.5.5',
  405: 'https://tools.ietf.org/html/rfc9110#section-15.5.6',
  500: 'https://tools.ietf.org/html/rfc9110#section-15.6.1',
}

export function problemDetails(status: number, detail?: string, errors?: Record<string, string[]>): ProblemDetails {
  const body: ProblemDetails = { type: TYPES[status] ?? 'about:blank', title: TITLES[status] ?? 'Error', status }
  if (detail) body.detail = detail
  if (errors && Object.keys(errors).length) body.errors = errors
  return body
}

/** Throw this from handlers and middleware: `throw problem(404, 'Order 123 was not found.')`. */
export function problem(status: number, detail?: string, errors?: Record<string, string[]>) {
  const body = problemDetails(status, detail, errors)
  return createError({ statusCode: status, statusMessage: body.title, data: body })
}

export function validationProblem(errors: Record<string, string[]>) {
  return problem(400, undefined, errors)
}
