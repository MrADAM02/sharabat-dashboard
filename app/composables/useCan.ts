// Permission check for components: const { can } = useCan(); can('orders.export').
// Checks permissions only, never roles; the server enforces the same rules.
export function useCan() {
  const auth = useAuthStore()
  return { can: auth.can }
}
