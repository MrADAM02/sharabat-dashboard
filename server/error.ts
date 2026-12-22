// Nitro error handler: every /api error leaves as RFC 7807 ProblemDetails (application/problem+json),
// like the future ASP.NET Core API. Thrown problems (server/utils/problem.ts) keep their body;
// anything else becomes a 500 without internals.
import type { ProblemDetails } from '#shared/types/common'

export default defineNitroErrorHandler((error, event) => {
  const status = error.statusCode || 500
  const data = error.data as Partial<ProblemDetails> | undefined
  const body: ProblemDetails = data && typeof data === 'object' && data.status === status && data.title
    ? (data as ProblemDetails)
    : problemDetails(status, status < 500 ? error.statusMessage || error.message : undefined)
  if (status >= 500) console.error('[api]', error)
  setResponseStatus(event, status)
  setResponseHeader(event, 'content-type', 'application/problem+json')
  setResponseHeader(event, 'cache-control', 'no-store')
  return send(event, JSON.stringify(body))
})
