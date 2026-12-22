/**
 * The only place numbers, money and dates are formatted. Never format by hand in components.
 *
 * Arabic uses `ar-SA-u-nu-latn-ca-gregory`: Latin digits and the Gregorian calendar. Bare `ar-SA`
 * would switch to Arabic-Indic digits (٠١٢٣) and the Hijri calendar.
 */
export const INTL_LOCALES = {
  ar: 'ar-SA-u-nu-latn-ca-gregory',
  en: 'en-SA',
} as const

export const TIME_ZONE = 'Asia/Riyadh'
export const CURRENCY = 'SAR'

type AppLocale = keyof typeof INTL_LOCALES
type DateInput = string | number | Date

// Intl constructors are relatively expensive; reuse them per locale + options.
const numberFormats = new Map<string, Intl.NumberFormat>()
const dateFormats = new Map<string, Intl.DateTimeFormat>()
const relativeFormats = new Map<string, Intl.RelativeTimeFormat>()
const listFormats = new Map<string, Intl.ListFormat>()

function cached<T>(cache: Map<string, T>, key: string, create: () => T): T {
  let value = cache.get(key)
  if (!value) {
    value = create()
    cache.set(key, value)
  }
  return value
}

function numberFormat(tag: string, options: Intl.NumberFormatOptions) {
  return cached(numberFormats, tag + JSON.stringify(options), () => new Intl.NumberFormat(tag, options))
}

function dateFormat(tag: string, options: Intl.DateTimeFormatOptions) {
  const withZone = { timeZone: TIME_ZONE, ...options }
  return cached(dateFormats, tag + JSON.stringify(withZone), () => new Intl.DateTimeFormat(tag, withZone))
}

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 60],
  ['minute', 60],
  ['hour', 24],
  ['day', 7],
  ['week', 4.345],
  ['month', 12],
  ['year', Number.POSITIVE_INFINITY],
]

export function useFormat() {
  const { locale } = useI18n()
  const tag = computed(() => INTL_LOCALES[locale.value as AppLocale] ?? INTL_LOCALES.ar)

  /** SAR amount. `compact` gives e.g. "1.2M SAR" for KPI cards and chart axes. */
  function money(value: number, opts: { compact?: boolean, decimals?: number } = {}) {
    const decimals = opts.decimals ?? (opts.compact ? 1 : 2)
    return numberFormat(tag.value, {
      style: 'currency',
      currency: CURRENCY,
      notation: opts.compact ? 'compact' : 'standard',
      minimumFractionDigits: opts.compact ? 0 : decimals,
      maximumFractionDigits: decimals,
    }).format(value)
  }

  function number(value: number, opts: Intl.NumberFormatOptions = {}) {
    return numberFormat(tag.value, { maximumFractionDigits: 0, ...opts }).format(value)
  }

  function compact(value: number) {
    return numberFormat(tag.value, { notation: 'compact', maximumFractionDigits: 1 }).format(value)
  }

  /** `value` is a ratio (0.123 → 12.3%). `signed` adds +/− for trend badges. */
  function percent(value: number, opts: { digits?: number, signed?: boolean } = {}) {
    return numberFormat(tag.value, {
      style: 'percent',
      maximumFractionDigits: opts.digits ?? 1,
      signDisplay: opts.signed ? 'exceptZero' : 'auto',
    }).format(value)
  }

  /** Calendar date in Riyadh time. Accepts ISO strings (UTC instants or YYYY-MM-DD). */
  function date(value: DateInput, style: 'short' | 'medium' | 'long' = 'medium') {
    return dateFormat(tag.value, { dateStyle: style }).format(toDate(value))
  }

  /** Calendar date with explicit Intl fields, e.g. { day: 'numeric', month: 'short' } for chart axes. */
  function dateWith(value: DateInput, options: Intl.DateTimeFormatOptions) {
    return dateFormat(tag.value, options).format(toDate(value))
  }

  /** "1–20 Dec 2026" / "1–20 ديسمبر 2026": a date range as one localized string. */
  function dateRange(from: DateInput, to: DateInput) {
    return dateFormat(tag.value, { day: 'numeric', month: 'short', year: 'numeric' }).formatRange(toDate(from), toDate(to))
  }

  /** "a, b and c" / "a وb وc". */
  function list(items: string[], type: 'conjunction' | 'unit' = 'unit') {
    return cached(listFormats, tag.value + type, () => new Intl.ListFormat(tag.value, { type, style: 'narrow' })).format(items)
  }

  function dateTime(value: DateInput, style: 'short' | 'medium' = 'medium') {
    return dateFormat(tag.value, { dateStyle: style, timeStyle: 'short' }).format(toDate(value))
  }

  function time(value: DateInput) {
    return dateFormat(tag.value, { timeStyle: 'short' }).format(toDate(value))
  }

  /** "3 minutes ago" / "قبل 3 دقائق". */
  function relative(value: DateInput, now: DateInput = Date.now()) {
    let delta = (toDate(value).getTime() - toDate(now).getTime()) / 1000
    const rtf = cached(relativeFormats, tag.value, () => new Intl.RelativeTimeFormat(tag.value, { numeric: 'auto' }))
    for (const [unit, size] of RELATIVE_STEPS) {
      if (Math.abs(delta) < size) return rtf.format(Math.round(delta), unit)
      delta /= size
    }
    return rtf.format(Math.round(delta), 'year')
  }

  return { locale: tag, money, number, compact, percent, date, dateWith, dateRange, dateTime, time, relative, list }
}

function toDate(value: DateInput): Date {
  if (value instanceof Date) return value
  // A bare YYYY-MM-DD is a Riyadh calendar date: anchor it at Riyadh noon so it never shifts a day.
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00+03:00`)
  return new Date(value)
}
