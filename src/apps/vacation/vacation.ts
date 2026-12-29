/**
 * Vacation (CBA Section 8): the days a Flight Attendant earns in a calendar year, from the
 * graduation date (the seniority date). The days earned in one year are bid by March 7 and taken
 * in the next vacation year, May to April (8.C.2.a, 8.D.1).
 *
 * The count is for the whole year: the years of service completed by December 31 give the days
 * per year (8.A.1). A year with less than 12 active months is prorated (8.A.2); a month counts
 * when the Flight Attendant is active for 15 or more days of it (8.A.3). Leaves are not known, so
 * only the first year is prorated. Calendar months stand in for the contractual months.
 */

/** CBA 8.A.1: days per year by the years of service completed. `to` is null for "26 +". */
export const ACCRUAL_TABLE: { from: number; to: number | null; days: number }[] = [
  { from: 1, to: 4, days: 7 },
  { from: 5, to: 5, days: 10 },
  { from: 6, to: 6, days: 12 },
  { from: 7, to: 9, days: 14 },
  { from: 10, to: 12, days: 18 },
  { from: 13, to: 15, days: 21 },
  { from: 16, to: 17, days: 23 },
  { from: 18, to: 25, days: 31 },
  { from: 26, to: null, days: 35 },
]

/** CBA 21.A.1: the first six months are probation. */
export const PROBATION_MONTHS = 6

/** CBA 8.B.1: hours paid for each vacation day. */
export const PAY_HOURS = 4

/** A block of 7 or more days in a row credits 4:00 a day; a shorter block, 3:30 (8.B.1). */
export const LONG_BLOCK = 7
export const SHORT_CREDIT_MINUTES = 3 * 60 + 30

/** The credit of a block of vacation days, in minutes. The pay is always 4:00 a day. */
export function creditMinutes(days: number): number {
  return days * (days >= LONG_BLOCK ? PAY_HOURS * 60 : SHORT_CREDIT_MINUTES)
}

/** CBA 8.E.1: 20% of the accrual can be held as filler days, to a maximum of 7. */
export const FILLER_SHARE = 0.2
export const FILLER_MAX = 7

/** The days per year for the years of service completed. Less than 1 year uses the first row. */
export function daysPerYear(completed: number): number {
  const row = ACCRUAL_TABLE.find((r) => completed <= (r.to ?? Infinity)) ?? ACCRUAL_TABLE[0]
  return row.days
}

/** The row of ACCRUAL_TABLE for the years completed. */
export function tableRow(completed: number): number {
  const i = ACCRUAL_TABLE.findIndex((r) => completed <= (r.to ?? Infinity))
  return i < 0 ? 0 : i
}

/** Full years from the graduation date to a day (a Feb 29 date has its anniversary on Mar 1). */
export function yearsCompleted(graduated: Date, on: Date): number {
  let years = on.getFullYear() - graduated.getFullYear()
  const anniversary = new Date(
    graduated.getFullYear() + years,
    graduated.getMonth(),
    graduated.getDate(),
  )
  if (anniversary > on) years--
  return Math.max(0, years)
}

/** The months of a calendar year with 15 or more active days from the graduation date (8.A.3). */
export function activeMonths(graduated: Date, year: number): number {
  let months = 0
  for (let m = 0; m < 12; m++) {
    const last = new Date(year, m + 1, 0)
    const first = graduated > new Date(year, m, 1) ? graduated : new Date(year, m, 1)
    if (first > last) continue
    if (last.getDate() - first.getDate() + 1 >= 15) months++
  }
  return months
}

export interface Accrual {
  /** The calendar year the days are earned in. */
  year: number
  /** Years of service completed by December 31 of that year. */
  completed: number
  /** Days per year for those years (8.A.1). */
  rate: number
  /** Months with 15 or more active days (12 after the first year). */
  months: number
  /** The days earned: the rate, prorated when months < 12, to the nearest whole day. */
  days: number
}

/** The days earned in a calendar year, or null when the graduation date is after that year. */
export function accrual(graduated: Date, year: number): Accrual | null {
  if (graduated.getFullYear() > year) return null
  const completed = yearsCompleted(graduated, new Date(year, 11, 31))
  const rate = daysPerYear(completed)
  const months = activeMonths(graduated, year)
  return { year, completed, rate, months, days: Math.round((rate * months) / 12) }
}

/** The day probation ends: six months after the graduation date. */
export function probationEnds(graduated: Date): Date {
  return new Date(
    graduated.getFullYear(),
    graduated.getMonth() + PROBATION_MONTHS,
    graduated.getDate(),
  )
}

/** CBA 8.E.1: filler days that can be held from an accrual (20%, to the nearest day, max 7). */
export function fillerDays(days: number): number {
  return Math.min(FILLER_MAX, Math.round(days * FILLER_SHARE))
}

/** The vacation year that starts in May of `year`: May 1 of `year` to April 30 of the next year. */
export function vacationYear(year: number): { start: Date; end: Date } {
  return { start: new Date(year, 4, 1), end: new Date(year + 1, 3, 30) }
}

/** The vacation year in force on a day: it starts in May of this year, or of the year before. */
export function vacationYearOn(on: Date): number {
  return on.getMonth() >= 4 ? on.getFullYear() : on.getFullYear() - 1
}

export interface BidStep {
  /** The latest day in the contract, or null for a step with no day (the buyback, in January). */
  date: Date | null
  what: string
  ref: string
}

/**
 * The steps of the annual bid in `year`, for the days earned in the year before. The dates are the
 * latest the contract allows (8.C); the company sets the real dates each year, often earlier.
 */
export function bidDates(year: number): BidStep[] {
  return [
    { date: null, what: 'Annual buyback, before the primary round', ref: 'CBA 8.F.1' },
    { date: new Date(year, 2, 7), what: 'Primary round closes', ref: 'CBA 8.C.2.a' },
    { date: new Date(year, 2, 15), what: 'Primary results posted', ref: 'CBA 8.C.2.a' },
    { date: new Date(year, 2, 23), what: 'Secondary round closes', ref: 'CBA 8.C.3' },
    { date: new Date(year, 2, 31), what: 'Final awards and assignments', ref: 'CBA 8.C.5' },
  ]
}

/** One date of a company bid timeline (all at 1200 DFW). */
export interface TimelineStep {
  date: Date
  what: string
}

/**
 * The real dates of the annual bid, from the company's timeline each year. Add a year when the
 * company posts it.
 */
export const BID_TIMELINES: Record<number, TimelineStep[]> = {
  2026: [
    { date: new Date(2026, 0, 5), what: 'Annual buyback opens' },
    { date: new Date(2026, 0, 12), what: 'Annual buyback closes' },
    { date: new Date(2026, 0, 16), what: 'Annual buyback award posted' },
    { date: new Date(2026, 0, 26), what: 'Primary round opens' },
    { date: new Date(2026, 1, 25), what: 'Primary round closes' },
    { date: new Date(2026, 2, 2), what: 'Primary results posted' },
    { date: new Date(2026, 2, 2), what: 'Secondary round opens' },
    { date: new Date(2026, 2, 9), what: 'Secondary round closes' },
    { date: new Date(2026, 2, 12), what: 'Final results posted' },
  ],
}

/** The newest year with a company timeline, up to `year`, or null. */
export function latestTimelineYear(year: number): number | null {
  const years = Object.keys(BID_TIMELINES)
    .map(Number)
    .filter((y) => y <= year)
  return years.length ? Math.max(...years) : null
}

/** The March of the next bid: this year until March 31 is over, else next year. */
export function nextBidYear(on: Date): number {
  const end = new Date(on.getFullYear(), 2, 31, 23, 59, 59)
  return on <= end ? on.getFullYear() : on.getFullYear() + 1
}

/** "1–4", "5", "26+": the years of a table row. */
export function rowYears(i: number): string {
  const r = ACCRUAL_TABLE[i]
  if (r.to === null) return `${r.from}+`
  return r.from === r.to ? `${r.from}` : `${r.from}–${r.to}`
}
