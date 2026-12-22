// Demand calendar: brand growth, the Saudi week, payday, seasons and real event dates.
// Day numbers are Riyadh day numbers (shared/utils/riyadh-time.ts).
import type { CollectionCode, PackType } from '../../shared/types/enums'
import { COLLECTIONS, PACK_TYPES } from '../../shared/utils/enum-values'
import { DAY_MS, dayOfWeek, dayToIsoDate } from '../../shared/utils/riyadh-time'
import type { EncodedCoupon } from '../../server/data/format'

/** Gregorian dates of Hijri events (Umm al-Qura, approximate to ±1 day). */
const HIJRI: Record<number, { ramadan: string, eidFitr: string, eidAdha: string }> = {
  2024: { ramadan: '2024-03-11', eidFitr: '2024-04-10', eidAdha: '2024-06-16' },
  2025: { ramadan: '2025-03-01', eidFitr: '2025-03-30', eidAdha: '2025-06-06' },
  2026: { ramadan: '2026-02-18', eidFitr: '2026-03-20', eidAdha: '2026-05-27' },
  2027: { ramadan: '2027-02-08', eidFitr: '2027-03-10', eidAdha: '2027-05-16' },
  2028: { ramadan: '2028-01-28', eidFitr: '2028-02-26', eidAdha: '2028-05-05' },
  2029: { ramadan: '2029-01-16', eidFitr: '2029-02-14', eidAdha: '2029-04-24' },
}

export interface DayFactors {
  /** Multiplier on the expected number of orders. */
  demand: number
  collection: Record<CollectionCode, number>
  pack: Record<PackType, number>
  /** The limited National Day colourway is on sale. */
  nationalDay: boolean
  /** Index into `coupons` of the event coupon running today, or -1. */
  eventCoupon: number
}

export interface Calendar {
  days: DayFactors[]
  /** Event and evergreen coupons; evergreen ones come first. */
  coupons: EncodedCoupon[]
  /** Years the window touches that have no Hijri dates in the table. */
  missingHijriYears: number[]
}

function dayOf(y: number, m: number, d: number): number {
  return Date.UTC(y, m - 1, d) / DAY_MS
}

function parts(day: number): { y: number, m: number, d: number } {
  const date = new Date(day * DAY_MS)
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() }
}

function isoDay(value: string): number {
  return Date.parse(`${value}T00:00:00Z`) / DAY_MS
}

/** Black Friday = the day after the fourth Thursday of November; Saudi stores call it White Friday. */
function whiteFriday(year: number): number {
  const nov1 = dayOf(year, 11, 1)
  const firstThursday = nov1 + ((4 - dayOfWeek(nov1) + 7) % 7)
  return firstThursday + 21 + 1
}

/** Sun … Sat. Thursday night and the Fri/Sat weekend are the busiest. */
const WEEKDAY = [0.96, 0.92, 0.93, 0.99, 1.12, 1.08, 1.04]

interface Span { from: number, to: number }
const inSpan = (day: number, s: Span) => day >= s.from && day <= s.to

export function buildCalendar(firstDay: number, lastDay: number): Calendar {
  const firstYear = parts(firstDay).y
  const lastYear = parts(lastDay).y
  const coupons: EncodedCoupon[] = [
    { code: 'WELCOME10', campaign: { ar: 'خصم الطلب الأول', en: 'First-order welcome' }, discountType: 'percent', discountValue: 10, minSubtotal: 0, from: dayToIsoDate(firstDay), to: dayToIsoDate(lastDay) },
    { code: 'INSTA15', campaign: { ar: 'متابعو إنستغرام', en: 'Instagram followers' }, discountType: 'percent', discountValue: 15, minSubtotal: 0, from: dayToIsoDate(firstDay), to: dayToIsoDate(lastDay) },
    { code: 'VIP50', campaign: { ar: 'عملاء VIP', en: 'VIP customers' }, discountType: 'fixed', discountValue: 5000, minSubtotal: 25000, from: dayToIsoDate(firstDay), to: dayToIsoDate(lastDay) },
  ]
  const missingHijriYears: number[] = []

  interface Event { span: Span, coupon?: number }
  const ramadans: { span: Span, lastTen: Span, eid: number }[] = []
  const adhas: Span[] = []
  const whiteFridays: { span: Span, peak: number }[] = []
  const nationals: { span: Span, peak: Span, sale: Span }[] = []
  const foundings: Span[] = []
  const schools: Span[] = []
  const events: Event[] = []

  const addCoupon = (span: Span, coupon: Omit<EncodedCoupon, 'from' | 'to'>) => {
    if (span.to < firstDay || span.from > lastDay) return
    coupons.push({ ...coupon, from: dayToIsoDate(span.from), to: dayToIsoDate(span.to) })
    events.push({ span, coupon: coupons.length - 1 })
  }

  for (let y = firstYear; y <= lastYear; y++) {
    const yy = String(y % 100).padStart(2, '0')
    const hijri = HIJRI[y]
    if (hijri) {
      const start = isoDay(hijri.ramadan)
      const eid = isoDay(hijri.eidFitr)
      const span = { from: start, to: eid - 1 }
      ramadans.push({ span, lastTen: { from: eid - 10, to: eid - 1 }, eid })
      addCoupon(span, { code: `RAMADAN${yy}`, campaign: { ar: `رمضان ${y}`, en: `Ramadan ${y}` }, discountType: 'percent', discountValue: 15, minSubtotal: 0 })
      const adha = isoDay(hijri.eidAdha)
      adhas.push({ from: adha - 8, to: adha - 1 })
      addCoupon({ from: adha - 8, to: adha + 2 }, { code: `EID${yy}`, campaign: { ar: `عيد الأضحى ${y}`, en: `Eid al-Adha ${y}` }, discountType: 'percent', discountValue: 10, minSubtotal: 0 })
    }
    else if (dayOf(y, 12, 31) >= firstDay && dayOf(y, 1, 1) <= lastDay) {
      missingHijriYears.push(y)
    }

    const founding = { from: dayOf(y, 2, 19), to: dayOf(y, 2, 23) }
    foundings.push(founding)
    addCoupon(founding, { code: `FOUNDING${yy}`, campaign: { ar: `يوم التأسيس ${y}`, en: `Founding Day ${y}` }, discountType: 'fixed', discountValue: 2700, minSubtotal: 15000 })

    const school = { from: dayOf(y, 8, 10), to: dayOf(y, 9, 5) }
    schools.push(school)
    addCoupon(school, { code: `SCHOOL${yy}`, campaign: { ar: `العودة للمدارس ${y}`, en: `Back to school ${y}` }, discountType: 'percent', discountValue: 15, minSubtotal: 0 })

    const national = { span: { from: dayOf(y, 9, 16), to: dayOf(y, 9, 25) }, peak: { from: dayOf(y, 9, 22), to: dayOf(y, 9, 23) }, sale: { from: dayOf(y, 9, 1), to: dayOf(y, 10, 5) } }
    nationals.push(national)
    addCoupon({ from: dayOf(y, 9, 18), to: dayOf(y, 9, 26) }, { code: `NATIONAL${y - 1930}`, campaign: { ar: `اليوم الوطني ${y - 1930}`, en: `National Day ${y - 1930}` }, discountType: 'percent', discountValue: 23, minSubtotal: 0 })

    const wf = whiteFriday(y)
    const wfSpan = { from: wf - 4, to: wf + 3 }
    whiteFridays.push({ span: wfSpan, peak: wf })
    addCoupon(wfSpan, { code: `WHITEFRIDAY${yy}`, campaign: { ar: `الجمعة البيضاء ${y}`, en: `White Friday ${y}` }, discountType: 'percent', discountValue: 25, minSubtotal: 0 })
  }

  const days: DayFactors[] = []
  for (let day = firstDay; day <= lastDay; day++) {
    const { m, d } = parts(day)
    const collection = Object.fromEntries(COLLECTIONS.map(c => [c, 1])) as Record<CollectionCode, number>
    const pack = Object.fromEntries(PACK_TYPES.map(p => [p, 1])) as Record<PackType, number>
    let demand = WEEKDAY[dayOfWeek(day)]!

    // Government payday is the 27th.
    if (d === 27) demand *= 1.25
    else if (d === 26 || d === 28) demand *= 1.12
    else if (d === 29 || d === 30) demand *= 1.05

    const winter = m === 11 || m === 12 || m === 1 || m === 2
    const summer = m >= 6 && m <= 9
    if (winter) {
      collection.crew *= 1.9
      collection.classic *= 1.3
      collection.ankle *= 0.75
      collection.noShow *= 0.7
    }
    if (summer) {
      demand *= 0.93 // travel season
      collection.noShow *= 1.45
      collection.ankle *= 1.35
      collection.crew *= 0.35
    }

    for (const r of ramadans) {
      if (inSpan(day, r.span)) demand *= 1.25
      if (inSpan(day, r.lastTen)) {
        demand *= 1.6
        pack.giftBox *= 5
      }
      if (day === r.eid) demand *= 0.7
      else if (day > r.eid && day <= r.eid + 3) demand *= 1.05
    }
    for (const a of adhas) {
      if (inSpan(day, a)) {
        demand *= 1.35
        pack.giftBox *= 2.5
      }
    }
    for (const f of foundings) if (inSpan(day, f)) demand *= 1.3
    for (const s of schools) {
      if (inSpan(day, s)) {
        collection.kids *= 3
        pack.pack5 *= 1.3
      }
    }
    let nationalDay = false
    for (const n of nationals) {
      if (inSpan(day, n.span)) demand *= 1.5
      if (inSpan(day, n.peak)) demand *= 1.45
      if (inSpan(day, n.sale)) nationalDay = true
    }
    for (const w of whiteFridays) {
      if (inSpan(day, w.span)) demand *= day === w.peak ? 3.6 : day > w.peak ? 3 : 2.6
    }

    const running = events.filter(e => inSpan(day, e.span) && e.coupon !== undefined)
    days.push({ demand, collection, pack, nationalDay, eventCoupon: running.length ? running[running.length - 1]!.coupon! : -1 })
  }

  return { days, coupons, missingHijriYears }
}
