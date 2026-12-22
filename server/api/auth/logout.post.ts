// POST /api/auth/logout → 204, forgets the demo role cookie.
export default defineEventHandler((event) => {
  deleteCookie(event, ROLE_COOKIE, { path: '/' })
  setResponseStatus(event, 204)
  return null
})
