/**
 * An estimate of the pay of an HI1 month, in cents: credit pay, premiums and per diem, and the two
 * paychecks. No DOM. The rates are from the contract:
 * - CBA 3.A hourly rates (Pay Rate tool), CBA 4.A per diem.
 * - CBA 3.D boarding pay (half the hourly rate for the on-board minutes, CBA 11.M and 14.F).
 * - CBA 3.E holding $7.00, 3.F understaffing $10.50, 3.I random test $15.00, 3.J Speaker $2.00.
 * - CBA 3.K Holiday Day(s): 100% over the hourly rate for the hours flown on the day.
 * - CBA 3.O: on the 30th, 37.5 hours; the balance on the 15th of the next month.
 * - FOS guide: PPROJ is the pay projection without Red Flag. Red Flag adds 50% (a line item).
 */
import { holidayDays } from '../holidays/days'
import { RATES, columnOn, payCents, yearOfService } from '../payrate/rates'
import { toMinutes, type Entry, type Hi1, type Numbers } from './hi1'

type Sequence = Extract<Entry, { kind: 'sequence' }>

/** CBA 4.A.1, cents an hour, one pair (domestic, international) for each column of CBA 3.A. */
export const PER_DIEM: Array<[domestic: number, international: number]> = [
  [285, 340],
  [290, 345],
  [295, 350],
  [300, 355],
  [305, 360],
]

/** Cents an hour, or cents for each test. */
export const HOLDING = 700
export const UNDERSTAFFING = 1050
export const SPEAKER = 200
export const RANDOM_TEST = 1500

/** CBA 3.O.2: the pay on the 30th is 37.5 hours. */
export const ADVANCE_MINUTES = 37 * 60 + 30

/** The on-board minutes for each live flight (CBA 11.M and 14.F), the choices on the screen. */
export const BOARDING_CHOICES = [
  { minutes: 30, label: '30 min: narrowbody, less than 161 seats' },
  { minutes: 35, label: '35 min: 161 seats or more, or widebody' },
  { minutes: 45, label: '45 min: international non-IPD' },
  { minutes: 50, label: '50 min: IPD' },
]

export interface PayLine {
  id: string
  label: string
  /** How the line is worked out, for example "54:20 × $37.91". */
  detail: string
  /** Null when the hourly rate is not known or the line has no rate. */
  cents: number | null
}

export interface Paycheck {
  date: Date
  cents: number
}

export interface PayEstimate {
  /** The first day of the HI1 month. */
  month: Date
  /** Cents an hour, or null when there is no graduation date. */
  rate: number | null
  year: number | null
  pay: PayLine[]
  perDiem: PayLine[]
  total: number
  /** Null when the rate is not known. */
  advance: Paycheck | null
  balance: Paycheck | null
  /** True when the hourly rate changes during the month (an anniversary or Oct 1). */
  rateChanges: boolean
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** "31DEC26" → 1 Dec 2026 (local). Null when it cannot be read. */
export function monthOf(monthEnding: string): Date | null {
  const m = /^(\d{2})([A-Z]{3})(\d{2})$/.exec(monthEnding)
  const month = m ? MONTHS.indexOf(m[2]) : -1
  if (!m || month < 0) return null
  return new Date(2000 + Number(m[3]), month, 1)
}

/** "$37.91" for a rate in cents. */
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`
/** 1030 → "17:10" */
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`

/** The minutes in the last "h.mm" of a header value ("SP -   0.00" → 0), or 0. */
function headerMinutes(hi1: Hi1, key: string): number {
  const value = hi1.header.find((f) => f.key === key)?.value ?? ''
  const m = /(\d+\.\d{2})\s*$/.exec(value)
  const min = m ? toMinutes(m[1]) : NaN
  return Number.isNaN(min) ? 0 : min
}

const hasHeader = (hi1: Hi1, key: string) =>
  hi1.header.some((f) => f.key === key && /\d+\.\d{2}/.test(f.value))

/** The pay hours of a line item or a row: GRTR, else GTTL, else the greater of SKED and ACT. */
function hoursOf(n: Numbers): number {
  return n.grtr ?? n.gttl ?? Math.max(n.sked ?? 0, n.act ?? 0)
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

/** The date of an HI1 day in a sequence: a day lower than the first day is in the next month. */
function dateOf(month: Date, seq: Sequence, day: number): Date {
  const next = day < seq.firstDay ? 1 : 0
  return new Date(month.getFullYear(), month.getMonth() + next, day)
}

/** The hours flown on Holiday Days (CBA 3.K.1), from the rows of the sequences. */
export function holidayHours(hi1: Hi1, month: Date): { minutes: number; days: string[] } {
  const y = month.getFullYear()
  const holidays = [...holidayDays(y - 1), ...holidayDays(y)]
  let minutes = 0
  const days = new Set<string>()
  for (const e of hi1.entries) {
    if (e.kind !== 'sequence' || e.removed || e.training) continue
    e.rows.forEach((row, i) => {
      const date = dateOf(month, e, e.rowDays[i] ?? e.lastDay)
      const holiday = holidays.find((h) => sameDay(h.date, date))
      if (!holiday) return
      minutes += hoursOf(row)
      days.add(holiday.name)
    })
  }
  return { minutes, days: [...days] }
}

/** The live flights: not removed, not a deadhead, not cancelled, in sequences you keep. */
export function liveFlights(hi1: Hi1): number {
  let n = 0
  for (const e of hi1.entries) {
    if (e.kind !== 'sequence' || e.removed || e.training) continue
    n += e.flights.filter((f) => f.mark === '-' || f.mark === 'S').length
  }
  return n
}

/** CBA 3.O.1 and 3: the 30th (the last day of February) or the business day before it. */
function advanceDate(month: Date): Date {
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const d = new Date(month.getFullYear(), month.getMonth(), Math.min(30, last))
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1)
  return d
}

/** The 15th of the next month, or the business day after it. */
function balanceDate(month: Date): Date {
  const d = new Date(month.getFullYear(), month.getMonth() + 1, 15)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return d
}

/** The hourly rate on a day, or null with no graduation date (or before it). */
function rateOn(graduated: Date | null, day: Date): { rate: number; year: number } | null {
  if (!graduated) return null
  const year = yearOfService(graduated, day)
  if (year === null) return null
  return { rate: RATES[year - 1][columnOn(day)], year }
}

/**
 * The estimate. `graduated` gives the hourly rate (the rate on the first day of the month).
 * `boardingMinutes` is the on-board time for each live flight.
 */
export function estimatePay(
  hi1: Hi1,
  graduated: Date | null,
  boardingMinutes: number,
): PayEstimate | null {
  const month = monthOf(hi1.monthEnding)
  if (!month) return null
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const first = rateOn(graduated, month)
  const rate = first?.rate ?? null
  const rateChanges = !!first && rateOn(graduated, last)?.rate !== first.rate
  const at = (minutes: number, centsAnHour: number | null) =>
    centsAnHour === null ? null : payCents(minutes, centsAnHour)
  const rateText = rate === null ? 'your rate' : dollars(rate)
  const pay: PayLine[] = []

  // Credit pay: PPROJ, else PROJ, else the sum of the schedule. A Reserve has the guarantee.
  const reserve = hi1.entries[0]?.st === '62'
  const key = hasHeader(hi1, 'PPROJ') ? 'PPROJ' : hasHeader(hi1, 'PROJ') ? 'PROJ' : ''
  let credit = key ? headerMinutes(hi1, key) : hi1.creditTotal
  let creditLabel = key ? `Credit pay (${key})` : 'Credit pay (your schedule)'
  const guarantee = headerMinutes(hi1, 'ADJ') || headerMinutes(hi1, 'GUAR ORIG')
  if (reserve && guarantee > credit) {
    credit = guarantee
    creditLabel = 'Credit pay (Reserve guarantee)'
  }
  pay.push({
    id: 'credit',
    label: creditLabel,
    detail: `${hm(credit)} × ${rateText}`,
    cents: at(credit, rate),
  })

  const items = hi1.entries.filter((e) => e.kind === 'item')

  // Red Flag: PPROJ does not have it.
  const redFlag = items
    .filter((e) => e.name.startsWith('RED FLAG'))
    .reduce((sum, e) => sum + hoursOf(e.numbers), 0)
  if (redFlag > 0)
    pay.push({
      id: 'red-flag',
      label: 'Red Flag (50% more)',
      detail: `${hm(redFlag)} × ${rateText}`,
      cents: at(redFlag, rate),
    })

  // Holiday Day(s): 100% more for the hours flown on the day.
  const holiday = holidayHours(hi1, month)
  if (holiday.minutes > 0)
    pay.push({
      id: 'holiday',
      label: 'Holiday pay (100% more)',
      detail: `${hm(holiday.minutes)} × ${rateText}: ${holiday.days.join(', ')}`,
      cents: at(holiday.minutes, rate),
    })

  // Boarding pay: half the rate for the on-board minutes of each live flight.
  const flights = liveFlights(hi1)
  if (flights > 0)
    pay.push({
      id: 'boarding',
      label: 'Boarding pay',
      detail: `${flights} ${flights === 1 ? 'flight' : 'flights'} × ${boardingMinutes} min × half of ${rateText}`,
      cents: rate === null ? null : payCents(flights * boardingMinutes, rate / 2),
    })

  // Position premium: "PP 2.50" has the rate on the line.
  for (const e of items.filter((i) => /^PP\b/.test(i.name))) {
    const m = /(\d+\.\d{2})/.exec(e.name)
    const minutes = hoursOf(e.numbers)
    const cents = m ? Math.round(Number(m[1]) * 100) : null
    pay.push({
      id: `pp-${e.day}-${e.name}`,
      label: 'Position premium',
      detail:
        cents === null
          ? `${hm(minutes)}, rate not on the line`
          : `${hm(minutes)} × ${dollars(cents)}`,
      cents: at(minutes, cents),
    })
  }

  // Fixed amounts from the header.
  const fixed: Array<[id: string, key: string, label: string, cents: number]> = [
    ['holding', 'H/G', 'Holding and ground time', HOLDING],
    ['understaffing', 'U/S', 'Understaffing', UNDERSTAFFING],
    ['speaker', 'LANG', 'Speaker (language)', SPEAKER],
  ]
  // With no H/G line (the FOS HI1), holding is the sum of the HLDGTME and GRDTME items.
  const holdingItems = items
    .filter((e) => /^(HLDGTME|GRDTME)\b/.test(e.name))
    .reduce((sum, e) => sum + hoursOf(e.numbers), 0)
  for (const [id, k, label, cents] of fixed) {
    const minutes = k === 'H/G' && !hasHeader(hi1, k) ? holdingItems : headerMinutes(hi1, k)
    if (minutes > 0)
      pay.push({
        id,
        label,
        detail: `${hm(minutes)} × ${dollars(cents)}`,
        cents: at(minutes, cents),
      })
  }

  const tests = items.filter((e) => e.name.startsWith('RANDOM')).length
  if (tests > 0)
    pay.push({
      id: 'random',
      label: 'Random tests',
      detail: `${tests} × ${dollars(RANDOM_TEST)}`,
      cents: tests * RANDOM_TEST,
    })

  // Per diem: D EXP and I EXP; MISC EXP (training) at the domestic rate.
  const [domestic, international] = PER_DIEM[columnOn(month)]
  const perDiem: PayLine[] = []
  const expenses: Array<[id: string, key: string, label: string, cents: number]> = [
    ['d-exp', 'D EXP', 'Domestic per diem', domestic],
    ['i-exp', 'I EXP', 'International per diem', international],
    ['misc-exp', 'MISC EXP', 'Training per diem', domestic],
  ]
  for (const [id, k, label, cents] of expenses) {
    const minutes = headerMinutes(hi1, k)
    if (minutes > 0)
      perDiem.push({
        id,
        label,
        detail: `${hm(minutes)} × ${dollars(cents)}`,
        cents: at(minutes, cents),
      })
  }

  const total = [...pay, ...perDiem].reduce((sum, l) => sum + (l.cents ?? 0), 0)
  const advance =
    rate === null ? null : { date: advanceDate(month), cents: payCents(ADVANCE_MINUTES, rate) }
  const balance = advance ? { date: balanceDate(month), cents: total - advance.cents } : null
  return {
    month,
    rate,
    year: first?.year ?? null,
    pay,
    perDiem,
    total,
    advance,
    balance,
    rateChanges,
  }
}
