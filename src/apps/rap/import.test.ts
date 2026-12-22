import { describe, expect, it } from 'vitest'
import csv from '../../../content/rap/rap-times.csv?raw'
import { findMonth, findRapRows, mergeMonth } from './import'
import { parseRapTimes } from './times'

// Part of the PBS cover sheet for December 2026, as pdftotext -layout gives it.
const FIRST_PAGE = `Flight Attendant Bid Packet
December 2026 (02Dec26-31Dec26)
 08Nov26
`
const SHEET = `
    American Airlines                                     6
RAP Start and End Times

                    BASE         RAP A                RAP B                RAP C             RAP D

                    BOS        0100-1300           0400-1600             1000-2200          1400-0200

                    DFW       0200-1400            0600-1800             1000-2200          1400-0200

                    LGA        0001-1200            0500-1700            1200-2400          1400-0200




                           Possible changes due to operational need will not be reflected
American Airlines                                                                                       7
`

describe('reading the PBS cover sheet', () => {
  it('finds the month and the rows of the RAP table', () => {
    expect(findMonth(FIRST_PAGE)).toEqual({
      month: 'DEC',
      line: 'December 2026 (02Dec26-31Dec26)',
    })
    expect(findRapRows(SHEET)).toEqual([
      { base: 'BOS', cells: ['0100-1300', '0400-1600', '1000-2200', '1400-0200'] },
      { base: 'DFW', cells: ['0200-1400', '0600-1800', '1000-2200', '1400-0200'] },
      { base: 'LGA', cells: ['0001-1200', '0500-1700', '1200-2400', '1400-0200'] },
    ])
  })

  it('stops with a clear error when the table is not there or looks different', () => {
    expect(() => findRapRows('no table')).toThrow(/RAP Start and End Times/)
    expect(() => findRapRows('RAP Start and End Times\n BASE RAP A RAP B\n')).toThrow(/header/)
    expect(findMonth('no month here')).toBeNull()
    // A month with no bid period after it is some other date, not the bid month.
    expect(findMonth('Preliminary Staffing Plan – November 2026')).toBeNull()
    // A bid period that starts in the month before: the month name still decides.
    expect(findMonth('January 2027 (31Dec26-01Feb27)')?.month).toBe('JAN')
  })
})

describe('putting a month in the CSV', () => {
  const rows = findRapRows(SHEET)

  it('replaces the rows of a month that is there, in its place', () => {
    const out = mergeMonth(csv, { month: 'DEC', rows })
    const months = parseRapTimes(out)
    expect(Object.keys(months)).toEqual(['NOV', 'DEC', 'JAN'])
    expect(Object.keys(months.DEC)).toEqual(['BOS', 'DFW', 'LGA'])
    expect(Object.keys(months.NOV)).toHaveLength(10)
  })

  it('adds a new month at the end and keeps the last three', () => {
    const out = mergeMonth(csv, { month: 'FEB', rows })
    expect(Object.keys(parseRapTimes(out))).toEqual(['DEC', 'JAN', 'FEB'])
    expect(Object.keys(parseRapTimes(mergeMonth(csv, { month: 'FEB', rows }, 4)))).toEqual([
      'NOV',
      'DEC',
      'JAN',
      'FEB',
    ])
  })
})
