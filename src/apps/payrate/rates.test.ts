import { describe, expect, it } from 'vitest'
import cba from '../../../content/cba/3-compensation.md?raw'
import { isGraduationDate } from './graduation'
import {
  columnOn,
  EFFECTIVE,
  formatCredit,
  formatMoney,
  nextChange,
  ordinal,
  parseCredit,
  parseDate,
  payCents,
  RATES,
  yearOfService,
} from './rates'

const day = (s: string) => parseDate(s)!

describe('the rates', () => {
  it('match the table in CBA 3.A', () => {
    const rows = [...cba.matchAll(/^\s*(\d+)(?:st|nd|rd|th) Year((?:\s+\$\d+\.\d\d){5})\s*$/gm)]
    expect(rows.map((r) => Number(r[1]))).toEqual(RATES.map((_, i) => i + 1))
    for (const [i, r] of rows.entries()) {
      const cents = [...r[2].matchAll(/\$(\d+)\.(\d\d)/g)].map((m) => Number(m[1] + m[2]))
      expect(cents, `${ordinal(i + 1)} year`).toEqual(RATES[i])
    }
    // The column dates are the ones in the table header.
    for (const d of EFFECTIVE) {
      const [y, mo, da] = d.split('-').map(Number)
      expect(cba).toContain(`${mo}/${da}/${y}`)
    }
  })
})

describe('the year of service', () => {
  const graduated = day('2020-03-15')

  it('goes up on each anniversary of the graduation date', () => {
    expect(yearOfService(graduated, day('2020-03-15'))).toBe(1)
    expect(yearOfService(graduated, day('2021-03-14'))).toBe(1)
    expect(yearOfService(graduated, day('2021-03-15'))).toBe(2)
    expect(yearOfService(graduated, day('2026-12-21'))).toBe(7)
  })

  it('stops at the 13th year, and is null before the graduation date', () => {
    expect(yearOfService(day('1990-01-01'), day('2026-12-21'))).toBe(13)
    expect(yearOfService(graduated, day('2020-03-14'))).toBeNull()
  })

  it('moves a Feb 29 anniversary to Mar 1', () => {
    const leap = day('2024-02-29')
    expect(yearOfService(leap, day('2025-02-28'))).toBe(1)
    expect(yearOfService(leap, day('2025-03-01'))).toBe(2)
  })
})

describe('the column in force', () => {
  it('is the last effective date on or before the day', () => {
    expect(columnOn(day('2024-01-01'))).toBe(0)
    expect(columnOn(day('2025-09-30'))).toBe(0)
    expect(columnOn(day('2025-10-01'))).toBe(1)
    expect(columnOn(day('2026-12-21'))).toBe(2)
    expect(columnOn(day('2031-01-01'))).toBe(4)
  })
})

describe('the next change of rate', () => {
  it('is the next anniversary or the next raise, the first of the two', () => {
    expect(nextChange(day('2020-03-15'), day('2026-12-21'))).toMatchObject({
      year: 8,
      col: 2,
      reason: 'year',
    })
    expect(nextChange(day('2020-11-01'), day('2026-12-21'))).toMatchObject({
      year: 7,
      col: 3,
      reason: 'raise',
    })
    expect(nextChange(day('1990-01-01'), day('2029-01-01'))).toBeNull()
    expect(nextChange(null, day('2026-12-21'))).toBeNull()
  })
})

describe('pay for credit hours', () => {
  it('reads hours as 75:30, 75.5, 75 or 75h 30m', () => {
    expect(parseCredit('75:30')).toBe(4530)
    expect(parseCredit('75.5')).toBe(4530)
    expect(parseCredit('75,5')).toBe(4530)
    expect(parseCredit('75')).toBe(4500)
    expect(parseCredit('75h 30m')).toBe(4530)
    expect(parseCredit('0:45')).toBe(45)
    expect(parseCredit('75:60')).toBeNull()
    expect(parseCredit('abc')).toBeNull()
    expect(parseCredit('')).toBeNull()
    expect(formatCredit(4530)).toBe('75:30')
  })

  it('is the hours times the rate, to the nearest cent', () => {
    expect(payCents(4530, 5680)).toBe(428840)
    expect(formatMoney(428840)).toBe('$4,288.40')
    expect(payCents(1, 3582)).toBe(60)
    expect(formatMoney(5)).toBe('$0.05')
  })

  it('names the years', () => {
    expect([1, 2, 3, 4, 11, 12, 13].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
    ])
  })
})

describe('the graduation date setting', () => {
  it('takes only real dates', () => {
    expect(isGraduationDate('2020-03-15')).toBe(true)
    expect(isGraduationDate('2020-02-30')).toBe(false)
    expect(isGraduationDate('1950-01-01')).toBe(false)
    expect(isGraduationDate('15/03/2020')).toBe(false)
    expect(isGraduationDate(20200315)).toBe(false)
  })
})
