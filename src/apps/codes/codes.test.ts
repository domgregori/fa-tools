import { describe, expect, it } from 'vitest'
import text from '../../../content/codes/codes.csv?raw'
import { normalize, payTone, readCodes, searchCodes } from './codes'

const codes = readCodes(text)
const get = (code: string) => codes.find((c) => c.code === code)!

describe('the codes data', () => {
  it('has each code once, with the uses of the APFA tables', () => {
    // 172 rows of the DECS code list (15 and OF are in it twice) and 61 of the common table.
    expect(codes.length).toBe(170)
    const uses = codes.flatMap((c) => c.uses)
    expect(uses.filter((u) => u.source === 'decs')).toHaveLength(172)
    expect(uses.filter((u) => u.source === 'common')).toHaveLength(61)
    expect(new Set(codes.map((c) => normalize(c.code))).size).toBe(codes.length)
    for (const c of codes) {
      expect(c.code, c.code).toMatch(/^[A-Z0-9]{2,3}$/)
      expect(c.uses.length, c.code).toBeGreaterThan(0)
      for (const u of c.uses) expect(['Add', 'Removal', 'Both', ''], c.code).toContain(u.action)
      // Every code of the common table is in the DECS code list too.
      expect(
        c.uses.some((u) => u.source === 'decs'),
        c.code,
      ).toBe(true)
    }
  })

  it('keeps the add and the removal of a code together', () => {
    expect(get('EV').uses.map((u) => [u.source, u.action, u.pay])).toEqual([
      ['common', 'Add', 'Paid'],
      ['common', 'Removal', 'Unpaid'],
      ['decs', 'Both', 'Paid'],
    ])
    expect(get('OR').group).toBe('ETB')
    expect(get('OR').uses[1].pay).toBe('Unpaid (but Reserve credit)')
  })

  it('gives the notes of the table', () => {
    expect(get('XP').uses[0].note).toContain('actual flying and value of the sequence')
    expect(get('JD').uses[0].note).toContain('JD 1')
    expect(get('SK').uses[0].note).toBe('')
  })

  it('has the codes that are only in the DECS code list, with the dues obligation', () => {
    expect(get('13').group).toBe('')
    expect(get('13').uses[0].description).toContain('Company Exposure')
    expect(get('SK').uses.find((u) => u.source === 'decs')?.dues).toBe('yes')
    expect(get('M3').uses[0].dues).toBe('No')
  })

  it('keeps both meanings of a code that the DECS list has twice', () => {
    expect(
      get('15')
        .uses.filter((u) => u.source === 'decs')
        .map((u) => u.description),
    ).toEqual(['Miscellaneous Removal by Scheduler', 'Unpaid ADJ'])
    expect(
      get('OF')
        .uses.filter((u) => u.source === 'decs')
        .map((u) => u.action),
    ).toEqual(['Removal', 'Add'])
  })
})

describe('pay', () => {
  it('reads paid, unpaid and other pay', () => {
    expect(payTone('Paid')).toBe('paid')
    expect(payTone('* Paid (but no credit)')).toBe('paid')
    expect(payTone('Unpaid (but Reserve credit)')).toBe('unpaid')
    expect(payTone('VC Pay')).toBe('other')
    expect(payTone('Add: Paid')).toBe('paid')
    expect(payTone('Removal: Paid, Add: No pay')).toBe('other')
    expect(payTone('')).toBe('none')
  })
})

describe('search', () => {
  it('finds a code in any case, with spaces', () => {
    expect(searchCodes(codes, ' xi ').exact?.code).toBe('XI')
    expect(searchCodes(codes, '').exact).toBeNull()
  })

  it('lists codes that start with the text, then codes with the words', () => {
    const x = searchCodes(codes, 'X').more.map((c) => c.code)
    expect(x.slice(0, 4)).toEqual(['XI', 'XF', 'XP', 'XR'])
    expect(x).toContain('XH')
    const sick = searchCodes(codes, 'sick')
    expect(sick.exact).toBeNull()
    expect(sick.more.map((c) => c.code)).toContain('SK')
    expect(sick.more.map((c) => c.code)).toContain('LC')
  })
})
