// Resolves the demo session for /api requests (see server/utils/session.ts). Like the future API,
// everything except signing in and reference data needs a session (401 otherwise); an unknown role
// is refused too.
const PUBLIC = new Set(['/api/auth/demo-login', '/api/auth/logout', '/api/lookups'])

export default defineEventHandler((event) => {
  if (!event.path.startsWith('/api/')) return
  const role = roleFromRequest(event)
  if (role === null) throw problem(401, 'Unknown demo role. Use one of: admin, storeManager, marketing, support.')
  if (role) event.context.session = sessionFor(role)
  else if (!PUBLIC.has(event.path.split('?')[0]!)) throw problem(401, 'Sign in first (POST /api/auth/demo-login).')
})
