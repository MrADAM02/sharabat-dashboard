// Unknown /api routes get a ProblemDetails 404 instead of the SPA shell.
export default defineEventHandler((event) => {
  throw problem(404, `No API endpoint at ${event.method} ${event.path.split('?')[0]}.`)
})
