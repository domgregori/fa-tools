/**
 * Pay Rate: the hourly rates in CBA 3.A, the year of service from the graduation date, and pay for
 * credit hours. Money is in cents, so sums do not drift.
 */

/** The dates the columns of CBA 3.A start, as local dates (YYYY-MM-DD). */
export const EFFECTIVE = ['2024-10-01', '2025-10-01', '2026-10-01', '2027-10-01', '2028-10-01']

/**
 * Cents an hour: one row for each year of service (1st to 13th), one column for each date in
 * EFFECTIVE. A test checks each value against the table in content/cba/3-compensation.md.
 */
export const RATES: number[][] = [
  [3582, 3681, 3791, 3905, 4042],
  [3797, 3901, 4018, 4139, 4284],
  [4040, 4151, 4276, 4404, 4558],
  [4303, 4421, 4554, 4691, 4855],
  [4739, 4869, 5015, 5165, 5346],
  [5367, 5515, 5680, 5850, 6055],
  [5921, 6084, 6267, 6455, 6681],
  [6111, 6279, 6467, 6661, 6894],
  [6280, 6453, 6647, 6846, 7086],
  [6515, 6694, 6895, 7102, 7351],
  [6694, 6878, 7084, 7297, 7552],
  [7012, 7205, 7421, 7644, 7912],
  [8224, 8450, 8704, 8965, 9279],
]

/** The last row: the 13th year and every year after it. */
export const TOP_YEAR = RATES.length

/** A local date from "YYYY-MM-DD", or null when it is not a real date. */
export function parseDate(text: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** The day `years` after the graduation date. A Feb 29 graduation date has its anniversary on Mar 1. */
function anniversary(graduated: Date, years: number): Date {
  return new Date(graduated.getFullYear() + years, graduated.getMonth(), graduated.getDate())
}

/**
 * The year of service on a day: 1 in the first year after the graduation date, 2 from the first
 * anniversary, and so on, up to TOP_YEAR. Null when the graduation date is after the day.
 */
export function yearOfService(graduated: Date, on: Date): number | null {
  const day = startOfDay(on)
  if (startOfDay(graduated) > day) return null
  let done = day.getFullYear() - graduated.getFullYear()
  if (anniversary(graduated, done) > day) done--
  return Math.min(done + 1, TOP_YEAR)
}

/** The column in force on a day: the last effective date on or before it (the first before 2024). */
export function columnOn(on: Date): number {
  const day = startOfDay(on)
  let col = 0
  EFFECTIVE.forEach((d, i) => {
    if (parseDate(d)! <= day) col = i
  })
  return col
}

/** The next change of rate after a day: a new year of service or a new column, the first of the two. */
export function nextChange(
  graduated: Date | null,
  on: Date,
): { date: Date; year: number; col: number; reason: 'year' | 'raise' } | null {
  const day = startOfDay(on)
  const col = columnOn(day)
  const year = graduated ? yearOfService(graduated, day) : null
  const raise = EFFECTIVE.map((d) => parseDate(d)!).find((d) => d > day)
  let step: Date | undefined
  if (graduated && year !== null && year < TOP_YEAR) step = anniversary(graduated, year)
  if (year === null) return null
  if (step && (!raise || step < raise)) return { date: step, year: year + 1, col, reason: 'year' }
  if (raise) return { date: raise, year, col: columnOn(raise), reason: 'raise' }
  return null
}

/**
 * Credit hours as minutes: "75:30", "75.5", "75" or "75h 30m". Null when it cannot be read.
 * Up to 999 hours.
 */
export function parseCredit(text: string): number | null {
  const t = text.trim().toLowerCase().replace(',', '.')
  let m = /^(\d{1,3}):([0-5]\d)$/.exec(t)
  if (m) return Number(m[1]) * 60 + Number(m[2])
  m = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(t)
  if (m) return Math.round((Number(m[1]) + Number('0.' + (m[2] ?? '0'))) * 60)
  m = /^(?:(\d{1,3})\s*h)?\s*(?:([0-5]?\d)\s*m)?$/.exec(t)
  if (m && (m[1] !== undefined || m[2] !== undefined))
    return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)
  return null
}

/** "75:30" */
export function formatCredit(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

/** Pay in cents for credit minutes at a rate in cents an hour, to the nearest cent. */
export function payCents(minutes: number, rate: number): number {
  return Math.round((minutes * rate) / 60)
}

/** "$4,289.40" */
export function formatMoney(cents: number): string {
  const dollars = Math.floor(cents / 100).toLocaleString('en-US')
  return `$${dollars}.${String(cents % 100).padStart(2, '0')}`
}

/** "1st", "2nd", "3rd", "4th" … "13th" */
export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${s}`
}

/** "Oct 1, 2026" */
export function formatDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
