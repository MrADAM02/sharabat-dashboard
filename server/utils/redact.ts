// Field-level permissions, applied to every response that carries finance or customer data.
// Pure (no h3) so tests can call it directly. The API is the authority: hiding a column in the UI
// is not enough, the field must not be in the payload.
import type { Permission } from '#shared/types/dto/access'

/** Cost, margin and profit fields: need finance.view. */
export const FINANCE_KEYS: ReadonlySet<string> = new Set([
  'costTotal', 'grossProfit', 'unitCost', 'cost', 'grossMarginPct', 'grossMargin', 'inventoryValue',
])
/** Phone fields, masked without customers.pii. */
const PHONE_KEYS: ReadonlySet<string> = new Set(['phone', 'customerPhone'])
export const MASK = '••••••'

/** "050 123 4567" → "05X XXX 4567". */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `05X XXX ${digits.slice(-4)}`
}

export interface RedactRules {
  finance: boolean
  pii: boolean
}

export function rulesFor(permissions: readonly Permission[]): RedactRules {
  return { finance: permissions.includes('finance.view'), pii: permissions.includes('customers.pii') }
}

/**
 * Deep-copies `value` without what the caller may not see:
 * - no finance.view: drops FINANCE_KEYS;
 * - no customers.pii: masks phones and `shippingAddress.line1`, drops `email`.
 * Use it on customer and order data only (staff e-mails in /users are not customer PII).
 */
export function redact<T>(value: T, permissions: readonly Permission[] | RedactRules): T {
  const rules = Array.isArray(permissions) ? rulesFor(permissions) : (permissions as RedactRules)
  if (rules.finance && rules.pii) return value
  return walk(value, rules, '') as T
}

// Hot path (exports walk thousands of rows): plain loops, no Object.entries, no recursion for primitives.
function walk(value: unknown, rules: RedactRules, parentKey: string): unknown {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) {
    const out = new Array<unknown>(value.length)
    for (let i = 0; i < value.length; i++) out[i] = walk(value[i], rules, parentKey)
    return out
  }
  const source = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const key in source) {
    const v = source[key]
    if (!rules.finance && FINANCE_KEYS.has(key)) continue
    if (!rules.pii) {
      if (key === 'email') continue
      if (typeof v === 'string' && PHONE_KEYS.has(key)) {
        out[key] = maskPhone(v)
        continue
      }
      if (key === 'line1' && parentKey === 'shippingAddress') {
        out[key] = MASK
        continue
      }
    }
    out[key] = v !== null && typeof v === 'object' ? walk(v, rules, key) : v
  }
  return out
}
