// Resolves the demo session for /api requests (see server/utils/session.ts).
// No role = admin until the M5 login page exists; an unknown role is refused.
export default defineEventHandler((event) => {
  if (!event.path.startsWith('/api/')) return
  const role = roleFromRequest(event)
  if (role === null) throw problem(401, 'Unknown demo role. Use one of: admin, storeManager, marketing, support.')
  event.context.session = sessionFor(role ?? DEFAULT_ROLE)
})
