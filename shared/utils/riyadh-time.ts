// Riyadh is UTC+3 all year (no DST), so Riyadh calendar maths is plain offset arithmetic.
// Store UTC; bucket by Riyadh day. This is the only place that knows the offset.
import type { IsoDate } from '../types/common'
import { civilFromDays, daysFromCivil } from './civil-date'

export const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000
export const DAY_MS = 24 * 60 * 60 * 1000

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Riyadh day number: whole days since 1970-01-01 in Riyadh. */
export function riyadhDay(epochMs: number): number {
  return Math.floor((epochMs + RIYADH_OFFSET_MS) / DAY_MS)
}

/** UTC instant at which a Riyadh day starts (00:00 Riyadh = 21:00Z the day before). */
export function riyadhDayStartMs(day: number): number {
  return day * DAY_MS - RIYADH_OFFSET_MS
}

export function dayToIsoDate(day: number): IsoDate {
  const [y, m, d] = civilFromDays(day)
  if (y < 1000 || y > 9999) return new Date(day * DAY_MS).toISOString().slice(0, 10)
  return `${y}-${m < 10 ? '0' : ''}${m}-${d < 10 ? '0' : ''}${d}`
}

export function isValidIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!))
  return d.getUTCFullYear() === +m[1]! && d.getUTCMonth() === +m[2]! - 1 && d.getUTCDate() === +m[3]!
}

/** Riyadh day number of a calendar date. Throws on malformed input; validate first. */
export function isoDateToDay(value: IsoDate): number {
  if (!isValidIsoDate(value)) throw new RangeError(`Invalid ISO date: ${value}`)
  return Date.parse(`${value}T00:00:00Z`) / DAY_MS
}

export function riyadhToday(nowMs: number = Date.now()): IsoDate {
  return dayToIsoDate(riyadhDay(nowMs))
}

export function addDays(value: IsoDate, days: number): IsoDate {
  return dayToIsoDate(isoDateToDay(value) + days)
}

/** Inclusive number of days in [from, to]. */
export function daysInRange(from: IsoDate, to: IsoDate): number {
  return isoDateToDay(to) - isoDateToDay(from) + 1
}

/** 0 = Sunday … 6 = Saturday (the Saudi week starts on Sunday). Day 0 (1970-01-01) was a Thursday. */
export function dayOfWeek(day: number): number {
  return (((day + 4) % 7) + 7) % 7
}

export function weekStartDay(day: number): number {
  return day - dayOfWeek(day)
}

export function monthStartDay(day: number): number {
  const [y, m] = civilFromDays(day)
  return daysFromCivil(y, m, 1)
}

/** ISO instant ("…Z", second precision) for an epoch in ms. */
export function toIsoDateTime(epochMs: number): string {
  return `${new Date(epochMs).toISOString().slice(0, 19)}Z`
}
