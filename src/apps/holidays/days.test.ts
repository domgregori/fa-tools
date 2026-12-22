import { describe, expect, it } from 'vitest'
import cba from '../../../content/cba/3-compensation.md?raw'
import { holidayDays, LAST_YEAR, periodsOf, thanksgiving, upcoming } from './days'

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

describe('Thanksgiving', () => {
  it('matches the APFA list of future Thanksgiving dates', () => {
    // docs/Pay Types - APFA: Wednesday before, Thanksgiving, Sunday after, Monday after.
    const apfa: Record<number, string[]> = {
      2026: ['2026-11-25', '2026-11-26', '2026-11-29', '2026-11-30'],
      2027: ['2027-11-24', '2027-11-25', '2027-11-28', '2027-11-29'],
      2028: ['2028-11-22', '2028-11-23', '2028-11-26', '2028-11-27'],
    }
    for (const [year, dates] of Object.entries(apfa)) {
      expect(
        holidayDays(Number(year))
          .slice(0, 4)
          .map((h) => iso(h.date)),
      ).toEqual(dates)
    }
    expect(iso(thanksgiving(2025))).toBe('2025-11-27')
  })
})

describe('the Holiday Days', () => {
  it('are the nine days of CBA 3.K.1', () => {
    const k = cba.slice(cba.indexOf('K. HOLIDAY'), cba.indexOf('2. Incentive Day(s)'))
    const listed = [...k.matchAll(/^[a-i]\. (.+)$/gm)].map((m) => m[1])
    expect(listed).toHaveLength(9)
    expect(holidayDays(2026)).toHaveLength(9)
    // The first four names are the contract's words; the December ones name the day after the "/".
    expect(
      holidayDays(2026)
        .slice(0, 4)
        .map((h) => h.name),
    ).toEqual(listed.slice(0, 4))
    expect(
      holidayDays(2026)
        .map((h) => iso(h.date))
        .slice(4),
    ).toEqual(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01'])
  })
})

describe('the critical periods', () => {
  it('are July 1–7, Wednesday before to Sunday after Thanksgiving, and Dec 22 – Jan 3', () => {
    const [july, tg, winter] = periodsOf(2027)
    expect([iso(july.start), iso(july.end)]).toEqual(['2027-07-01', '2027-07-07'])
    expect(july.days.filter((d) => d.holiday)).toEqual([])
    expect([iso(tg.start), iso(tg.end)]).toEqual(['2027-11-24', '2027-11-28'])
    expect([iso(winter.start), iso(winter.end)]).toEqual(['2027-12-22', '2028-01-03'])
    expect(winter.days).toHaveLength(13)
    expect(winter.days.filter((d) => d.holiday).map((d) => iso(d.date))).toEqual([
      '2027-12-24',
      '2027-12-25',
      '2027-12-26',
      '2027-12-31',
      '2028-01-01',
    ])
  })

  it('shows the Monday after Thanksgiving as a Holiday Day out of the critical period', () => {
    const tg = periodsOf(2026)[1]
    expect(tg.days.map((d) => [iso(d.date), d.critical, d.holiday !== null])).toEqual([
      ['2026-11-25', true, true],
      ['2026-11-26', true, true],
      ['2026-11-27', true, false],
      ['2026-11-28', true, false],
      ['2026-11-29', true, true],
      ['2026-11-30', false, true],
    ])
  })
})

describe('the periods shown', () => {
  const list = (d: Date) => upcoming(d).map((p) => `${p.kind} ${p.year}`)

  it('are in date order, from the period in progress or next, up to the end of 2028', () => {
    expect(list(new Date(2026, 11, 21))).toEqual([
      'winter 2026',
      'july 2027',
      'thanksgiving 2027',
      'winter 2027',
      'july 2028',
      'thanksgiving 2028',
      'winter 2028',
    ])
    // On Jan 3, the winter period of the year before is still in progress; on Jan 4 it is gone.
    expect(list(new Date(2027, 0, 3))[0]).toBe('winter 2026')
    expect(list(new Date(2027, 0, 4))[0]).toBe('july 2027')
    // The Monday after Thanksgiving keeps the period on the list for one more day.
    expect(list(new Date(2027, 10, 29))[0]).toBe('thanksgiving 2027')
    expect(LAST_YEAR).toBe(2028)
  })
})
