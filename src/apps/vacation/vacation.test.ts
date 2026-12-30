import { describe, expect, it } from 'vitest'
import cba from '../../../content/cba/8-vacation.md?raw'
import {
  accrual,
  ACCRUAL_TABLE,
  activeMonths,
  bidDates,
  creditMinutes,
  daysPerYear,
  fillerDays,
  nextBidYear,
  probationEnds,
  rowYears,
  vacationYearOn,
  yearsCompleted,
} from './vacation'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)

describe('the table of CBA 8.A.1', () => {
  it('has the same rows as the CBA text', () => {
    const block = /```text\n([\s\S]*?)```/.exec(cba)![1]
    const rows = [...block.matchAll(/^\s*(\d+)(?:-(\d+)|\s*\+)?\s+(\d+) days$/gm)].map((m) => ({
      from: Number(m[1]),
      to: m[2] ? Number(m[2]) : m[0].includes('+') ? null : Number(m[1]),
      days: Number(m[3]),
    }))
    expect(rows).toEqual(ACCRUAL_TABLE)
  })

  it('gives the days for the years completed', () => {
    expect([0, 1, 4, 5, 6, 7, 9, 10, 13, 16, 18, 25, 26, 40].map(daysPerYear)).toEqual([
      7, 7, 7, 10, 12, 14, 14, 18, 21, 23, 31, 31, 35, 35,
    ])
    expect(rowYears(0)).toBe('1–4')
    expect(rowYears(1)).toBe('5')
    expect(rowYears(8)).toBe('26+')
  })
})

describe('the accrual of a year', () => {
  it('counts the full years completed', () => {
    expect(yearsCompleted(d(2020, 6, 1), d(2026, 5, 31))).toBe(5)
    expect(yearsCompleted(d(2020, 6, 1), d(2026, 6, 1))).toBe(6)
    expect(yearsCompleted(d(2026, 6, 1), d(2026, 1, 1))).toBe(0)
  })

  it('counts the months with 15 or more active days', () => {
    expect(activeMonths(d(2026, 6, 1), 2026)).toBe(7)
    // June 16 to 30 is 15 days; June 17 to 30 is 14.
    expect(activeMonths(d(2026, 6, 16), 2026)).toBe(7)
    expect(activeMonths(d(2026, 6, 17), 2026)).toBe(6)
    expect(activeMonths(d(2020, 6, 1), 2026)).toBe(12)
  })

  it('uses the years completed by December 31, prorated in the first year', () => {
    expect(accrual(d(2020, 6, 1), 2026)).toEqual({
      year: 2026,
      completed: 6,
      rate: 12,
      months: 12,
      days: 12,
    })
    expect(accrual(d(2021, 6, 1), 2026)?.days).toBe(10)
    // Checked with a real accrual: 9 full years by Dec 31, 2025 gave 14 days, not 18.
    expect(accrual(d(2016, 8, 1), 2025)).toMatchObject({ completed: 9, days: 14 })
    // The first year: 7 months of 7 days a year is 4.08, so 4 days.
    expect(accrual(d(2026, 6, 1), 2026)).toMatchObject({ completed: 0, months: 7, days: 4 })
    expect(accrual(d(2027, 1, 5), 2026)).toBeNull()
  })

  it('ends probation six months after the graduation date', () => {
    expect(probationEnds(d(2026, 6, 1))).toEqual(d(2026, 12, 1))
  })
})

describe('filler days and dates', () => {
  it('holds 20% as filler days, to a maximum of 7 (8.E.1)', () => {
    expect(fillerDays(24)).toBe(5)
    expect(fillerDays(12)).toBe(2)
    expect(fillerDays(35)).toBe(7)
    expect(fillerDays(0)).toBe(0)
  })

  it('finds the vacation year and the next bid', () => {
    expect(vacationYearOn(d(2026, 12, 28))).toBe(2026)
    expect(vacationYearOn(d(2027, 4, 30))).toBe(2026)
    expect(vacationYearOn(d(2027, 5, 1))).toBe(2027)
    expect(nextBidYear(d(2026, 12, 28))).toBe(2027)
    expect(nextBidYear(d(2027, 3, 31))).toBe(2027)
    expect(nextBidYear(d(2027, 4, 1))).toBe(2028)
    expect(bidDates(2027).map((b) => b.date?.getDate() ?? null)).toEqual([null, 7, 15, 23, 31])
  })
})

describe('vacation pay and credit (CBA 8.B.1)', () => {
  it('credits 4:00 a day in a block of 7 or more days, and 3:30 a day in a shorter block', () => {
    expect(creditMinutes(7)).toBe(7 * 240)
    expect(creditMinutes(14)).toBe(14 * 240)
    expect(creditMinutes(6)).toBe(6 * 210)
    expect(creditMinutes(1)).toBe(210)
  })

  it('says it in the CBA text: paid at four hours, credited at three and one-half', () => {
    expect(cba).toContain(
      'Vacation days in blocks of less than seven (7) consecutive days will be paid at four (4) hours and credited at three and one-half (3.5) hours per day.',
    )
  })
})

describe('the company 2025 accrual chart (for the 2026-27 year)', () => {
  // Days by the months accrued, 1 to 12, for each total of the chart.
  const MONTHS: Record<number, number[]> = {
    7: [1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7],
    10: [1, 2, 3, 3, 4, 5, 6, 7, 8, 8, 9, 10],
    12: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    14: [1, 2, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14],
    18: [2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18],
    21: [2, 4, 5, 7, 9, 11, 12, 14, 16, 18, 19, 21],
    23: [2, 4, 6, 8, 10, 12, 13, 15, 17, 19, 21, 23],
    31: [3, 5, 8, 10, 13, 16, 18, 21, 23, 26, 28, 31],
    35: [3, 6, 9, 12, 15, 18, 20, 23, 26, 29, 32, 35],
  }
  // Years of service (2025 less the hire year) and the total, 0 to 30; before 1995: the 1995 rate.
  const TOTALS = [
    7, 7, 7, 7, 7, 10, 12, 14, 14, 14, 18, 18, 18, 21, 21, 21, 23, 23, 31, 31, 31, 31, 31, 31, 31,
    31, 35, 35, 35, 35, 35,
  ]

  it('gives the same days a year as the table of CBA 8.A.1', () => {
    TOTALS.forEach((days, years) => expect(daysPerYear(years), `${years} years`).toBe(days))
    expect(daysPerYear(40)).toBe(35)
  })

  it('prorates to the nearest day, as the chart does for each month', () => {
    for (const [total, row] of Object.entries(MONTHS))
      row.forEach((days, i) =>
        expect(Math.round((Number(total) * (i + 1)) / 12), `${total} days, ${i + 1} months`).toBe(
          days,
        ),
      )
  })

  it('counts the years by the hire year: a 2016 start has 9 years and 14 days in 2025', () => {
    expect(accrual(d(2016, 8, 1), 2025)).toMatchObject({ completed: 9, rate: 14, days: 14 })
    expect(accrual(d(2016, 1, 2), 2025)).toMatchObject({ completed: 9, rate: 14 })
    expect(accrual(d(2025, 3, 1), 2025)).toMatchObject({ completed: 0, rate: 7 })
  })
})
