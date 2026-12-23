import { describe, expect, it } from 'vitest'
import {
  addDays, dayOfWeek, dayToIsoDate, daysInRange, isoDateToDay, isValidIsoDate, monthStartDay, riyadhDay,
  riyadhDayStartMs, riyadhToday, weekStartDay,
} from '#shared/utils/riyadh-time'
import { civilFromDays, daysFromCivil } from '#shared/utils/civil-date'

describe('riyadh-time', () => {
  it('starts the Riyadh day at 21:00Z the previous UTC day', () => {
    const before = Date.parse('2026-03-01T20:59:59Z')
    const at = Date.parse('2026-03-01T21:00:00Z')
    expect(dayToIsoDate(riyadhDay(before))).toBe('2026-03-01')
    expect(dayToIsoDate(riyadhDay(at))).toBe('2026-03-02')
    expect(riyadhToday(at)).toBe('2026-03-02')
    expect(riyadhDayStartMs(isoDateToDay('2026-03-02'))).toBe(at)
  })

  it('round-trips dates and counts inclusive ranges', () => {
    expect(dayToIsoDate(isoDateToDay('2024-02-29'))).toBe('2024-02-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysInRange('2026-12-01', '2026-12-31')).toBe(31)
  })

  it('validates calendar dates', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false)
    expect(isValidIsoDate('2028-02-29')).toBe(true)
    expect(isValidIsoDate('2026-1-01')).toBe(false)
    expect(() => isoDateToDay('nope')).toThrow(RangeError)
  })

  it('uses a Sunday-first week', () => {
    const fri = isoDateToDay('2026-12-25') // a Friday
    expect(dayOfWeek(fri)).toBe(5)
    expect(dayToIsoDate(weekStartDay(fri))).toBe('2026-12-20')
    expect(dayToIsoDate(monthStartDay(fri))).toBe('2026-12-01')
  })
})

describe('civil-date arithmetic', () => {
  it('matches Date for every day from 1900 to 2100', () => {
    const DAY = 86_400_000
    const from = Date.UTC(1900, 0, 1) / DAY
    const to = Date.UTC(2100, 11, 31) / DAY
    for (let day = from; day <= to; day++) {
      const d = new Date(day * DAY)
      const iso = d.toISOString().slice(0, 10)
      const month = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / DAY
      if (civilFromDays(day).join() !== [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()].join()) throw new Error(`civilFromDays ${iso}`)
      if (daysFromCivil(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) !== day) throw new Error(`daysFromCivil ${iso}`)
      if (dayToIsoDate(day) !== iso) throw new Error(`dayToIsoDate ${iso}`)
      if (monthStartDay(day) !== month) throw new Error(`monthStartDay ${iso}`)
    }
    expect(true).toBe(true)
  })
})
