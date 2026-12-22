/**
 * Holidays: the critical periods of the Attendance & Performance Policy (October 2025, page 7)
 * and the Holiday Day(s) of CBA 3.K.1, worked out for each year. Local dates, no times.
 */

/** The last year shown: the APFA list of Thanksgiving dates and the CBA 3.A rates end in 2028. */
export const LAST_YEAR = 2028

export type PeriodKind = 'july' | 'thanksgiving' | 'winter'

export interface Day {
  date: Date
  /** In the critical period: work it all for an incentive point. */
  critical: boolean
  /** The Holiday Day name from CBA 3.K.1 (100% premium), or null. */
  holiday: string | null
}

export interface Period {
  kind: PeriodKind
  /** The year the period starts in (Dec 22, 2026 – Jan 3, 2027 is 2026). */
  year: number
  /** The first and last day of the critical period. */
  start: Date
  end: Date
  /** Every day to show, in order: the critical period and any Holiday Day next to it. */
  days: Day[]
}

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d)
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const same = (a: Date, b: Date) => a.getTime() === b.getTime()

/** Thanksgiving Day: the fourth Thursday of November. */
export function thanksgiving(year: number): Date {
  const first = day(year, 11, 1)
  const toThursday = (4 - first.getDay() + 7) % 7
  return addDays(first, toThursday + 21)
}

/** The Holiday Days of CBA 3.K.1 (a to i), with their dates in a year. */
export function holidayDays(year: number): Array<{ date: Date; name: string }> {
  const t = thanksgiving(year)
  return [
    { date: addDays(t, -1), name: 'Wednesday before Thanksgiving Day' },
    { date: t, name: 'Thanksgiving Day' },
    { date: addDays(t, 3), name: 'Sunday following Thanksgiving Day' },
    { date: addDays(t, 4), name: 'Monday following Thanksgiving Day' },
    { date: day(year, 12, 24), name: 'Christmas Eve' },
    { date: day(year, 12, 25), name: 'Christmas Day' },
    { date: day(year, 12, 26), name: 'The day following Christmas Day' },
    { date: day(year, 12, 31), name: 'New Year’s Eve' },
    { date: day(year + 1, 1, 1), name: 'New Year’s Day' },
  ]
}

function period(kind: PeriodKind, year: number, start: Date, end: Date, last = end): Period {
  const holidays = holidayDays(year)
  const days: Day[] = []
  for (let d = start; d <= last; d = addDays(d, 1)) {
    days.push({
      date: d,
      critical: d <= end,
      holiday: holidays.find((h) => same(h.date, d))?.name ?? null,
    })
  }
  return { kind, year, start, end, days }
}

/** The three periods of a year. */
export function periodsOf(year: number): Period[] {
  const t = thanksgiving(year)
  return [
    period('july', year, day(year, 7, 1), day(year, 7, 7)),
    // Wednesday before through the Sunday after; the Monday after is a Holiday Day only.
    period('thanksgiving', year, addDays(t, -1), addDays(t, 3), addDays(t, 4)),
    period('winter', year, day(year, 12, 22), day(year + 1, 1, 3)),
  ]
}

/** All periods in date order, from the one in progress (or next) up to LAST_YEAR. */
export function upcoming(today: Date): Period[] {
  const now = day(today.getFullYear(), today.getMonth() + 1, today.getDate())
  const all: Period[] = []
  for (let y = now.getFullYear() - 1; y <= LAST_YEAR; y++) all.push(...periodsOf(y))
  return all.filter((p) => p.days[p.days.length - 1].date >= now)
}

export const PERIOD_NAMES: Record<PeriodKind, string> = {
  july: 'July 4th week',
  thanksgiving: 'Thanksgiving',
  winter: 'Christmas and New Year',
}
