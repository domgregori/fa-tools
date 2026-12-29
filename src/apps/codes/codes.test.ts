import { describe, expect, it } from 'vitest'
import text from '../../../content/codes/codes.csv?raw'
import { normalize, payTone, readCodes, searchCodes } from './codes'

const codes = readCodes(text)
const get = (code: string) => codes.find((c) => c.code === code)!

describe('the codes data', () => {
  it('has each code once, with the uses of the APFA tables in one list', () => {
    // 170 codes. The 52 codes of the common table have its 61 lines, and two DECS lines with a
    // second meaning (15 Unpaid ADJ, OF Office Duty Supervisor). The other 118 have their DECS line.
    expect(codes.length).toBe(170)
    const uses = codes.flatMap((c) => c.uses)
    expect(uses.filter((u) => u.source === 'common')).toHaveLength(61)
    expect(uses.filter((u) => u.source === 'decs')).toHaveLength(118 + 2)
    expect(new Set(codes.map((c) => normalize(c.code))).size).toBe(codes.length)
    for (const c of codes) {
      expect(c.code, c.code).toMatch(/^[A-Z0-9]{2,3}$/)
      expect(c.uses.length, c.code).toBeGreaterThan(0)
      for (const u of c.uses) expect(['Add', 'Removal', 'Both', ''], c.code).toContain(u.action)
    }
  })

  it('uses the common table first: its lines replace the DECS line for the same use', () => {
    expect(get('EV').uses.map((u) => [u.source, u.action, u.pay])).toEqual([
      ['common', 'Add', 'Paid'],
      ['common', 'Removal', 'Unpaid'],
    ])
    expect(get('RO').uses.map((u) => u.description)).toEqual([
      'Future Open Time Sequence Assigned to a Reserve Flight Attendant by ROTA',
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
    // SK is in the common table: the dues obligation comes from its DECS line.
    expect(get('SK').uses.map((u) => u.source)).toEqual(['common'])
    expect(get('SK').uses[0].dues).toBe('yes')
    expect(get('M3').uses[0].dues).toBe('No')
  })

  it('keeps a second meaning that only the DECS list has', () => {
    expect(get('15').uses.map((u) => [u.source, u.description])).toEqual([
      ['common', 'Miscellaneous Removal by Scheduler'],
      ['decs', 'Unpaid ADJ'],
    ])
    expect(get('OF').uses.map((u) => [u.source, u.action, u.description])).toEqual([
      ['common', 'Add', 'Reserve on Days Off, Out of Base Pick Up'],
      ['decs', 'Removal', 'Office Duty Supervisor Flight Attendants'],
    ])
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
