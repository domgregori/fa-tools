import { describe, expect, it } from 'vitest'
import text from '../../../content/rap/rap-times.csv?raw'
import { monthFor, parseRapTime, parseRapTimes, rapLabel } from './times'

describe('the RAP times file', () => {
  const months = parseRapTimes(text)
  const times = months.DEC

  it('has the months in the order of the file', () => {
    expect(Object.keys(months)).toEqual(['NOV', 'DEC', 'JAN'])
    expect(monthFor(months, new Date('2026-12-21T12:00:00'))).toBe('DEC')
    expect(monthFor(months, new Date('2027-01-05T12:00:00'))).toBe('JAN')
    // A month that is not in the file: the first month.
    expect(monthFor(months, new Date('2027-05-05T12:00:00'))).toBe('NOV')
  })

  it('has the ten bases in each month, each with RAP A to D', () => {
    expect(Object.keys(times)).toEqual([
      'BOS',
      'CLT',
      'DCA',
      'DFW',
      'LAX',
      'LGA',
      'MIA',
      'ORD',
      'PHL',
      'PHX',
    ])
    for (const [month, bases] of Object.entries(months)) {
      expect(Object.keys(bases), month).toEqual(Object.keys(times))
      for (const [base, raps] of Object.entries(bases))
        expect(Object.keys(raps), `${month} ${base}`).toEqual(['A', 'B', 'C', 'D'])
    }
  })

  it('reads the times, also a start at 00:01, an end at 24:00 and an end the next day', () => {
    expect(times.DFW.A).toEqual({ start: 120, end: 840 })
    expect(times.CLT.A).toEqual({ start: 1, end: 720 })
    expect(times.LGA.C).toEqual({ start: 720, end: 1440 })
    expect(times.BOS.D).toEqual({ start: 840, end: 1560 })
    expect(rapLabel(times.BOS.D!)).toBe('1400–0200')
    expect(rapLabel(times.LGA.C!)).toBe('1200–2400')
  })

  it('refuses a bad file', () => {
    const head = 'month,base,A,B,C,D\n'
    expect(() => parseRapTimes('base,A,B,C,D\nDFW,0200-1400,,,')).toThrow()
    expect(() => parseRapTimes(head + 'DEC,DFW,0200-1460,,,')).toThrow()
    expect(() => parseRapTimes(head + 'DECEMBER,DFW,0200-1400,,,')).toThrow()
    expect(() => parseRapTimes(head + 'DEC,DFW,0200-1400,,,\nDEC,DFW,0300-1500,,,')).toThrow()
    expect(() => parseRapTime('2500-0100')).toThrow()
    expect(parseRapTimes(head + 'DEC,DFW,0200-1400,,,').DEC.DFW).toEqual({
      A: { start: 120, end: 840 },
    })
  })
})
