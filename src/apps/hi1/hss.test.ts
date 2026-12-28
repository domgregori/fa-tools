import { describe, expect, it } from 'vitest'
import cancelledSample from '../../../tests/data/hss-cancelled.txt?raw'
import deadheadSample from '../../../tests/data/hss-deadhead.txt?raw'
import domesticSample from '../../../tests/data/hss-domestic.txt?raw'
import internationalSample from '../../../tests/data/hss-international.txt?raw'
import { checkRigs, isHss, parseHss } from './hss'

const domestic = parseHss(domesticSample)
const international = parseHss(internationalSample)
const deadhead = parseHss(deadheadSample)
const cancelled = parseHss(cancelledSample)

describe('isHss', () => {
  it('finds a SEQ line and nothing else', () => {
    expect(isHss('SEQ  12 BASE DFW')).toBe(true)
    expect(isHss('MONTH ENDING ...')).toBe(false)
  })
})

describe('hss-domestic.txt', () => {
  it('reads the header', () => {
    expect(domestic).toMatchObject({
      seq: '2545',
      base: 'DFW',
      sel: '1234',
      scope: 'DOM',
      equipment: '777',
      flags: ['ORG SCH'],
      positions: ['FA8', 'FA5'],
    })
    expect(domestic.unread).toEqual([])
  })

  it('reads one duty period with four legs', () => {
    expect(domestic.duties).toHaveLength(1)
    const dp = domestic.duties[0]
    expect(dp.legs.map((l) => l.kind)).toEqual(['sked', 'act', 'sked', 'act'])
    expect(dp.legs[1]).toEqual({
      kind: 'act',
      day: 11,
      equipment: '83',
      flight: '3184',
      from: 'MIA',
      dep: '1142',
      to: 'CLT',
      arr: '1337',
      code: '',
      deadhead: '',
      cancelled: false,
      fly: 115,
      gtr: 134,
      grd: 178,
      extra: '',
    })
    expect(dp.legs[3].fly).toBe(115)
    expect(dp.legs[3].gtr).toBe(131)
    expect(dp.legs[3].grd).toBeUndefined()
  })

  it('reads the pay lines and the totals', () => {
    const dp = domestic.duties[0]
    expect(dp).toMatchObject({
      value: 265,
      valueKind: 'GTR',
      pc: 35,
      pcCode: 'G',
      tl: 300,
      skdOnDuty: 501,
      actOnDuty: 485,
      signIn: '1040/11',
      release: '1845/11',
    })
    expect(domestic.expenses).toEqual([
      { key: 'TAXABLE EXP', value: 501 },
      { key: 'D EXP', value: 501 },
    ])
    expect(domestic.understaffing).toBe(0)
    expect(domestic.abSeq).toBe(300)
    expect(domestic.total).toEqual({
      kind: 'GTR',
      value: 265,
      pc: 35,
      tl: 300,
      ptl: 300,
      tafb: 501,
    })
  })

  it('checks the RIGs', () => {
    expect(checkRigs(domestic)).toEqual({
      flying: 265,
      minDay: 300,
      dutyRig: 265,
      tripRig: 143,
      greatest: 300,
      greatestName: 'minDay',
      tl: 300,
      diff: 0,
      sit: [{ city: 'CLT', ground: 178, pay: 14 }],
      sitPay: 14,
    })
  })
})

describe('hss-international.txt', () => {
  it('reads the header', () => {
    expect(international).toMatchObject({
      seq: '683',
      scope: 'INT',
      equipment: '777',
      flags: ['LPAY', 'IPD'],
      languages: ['PO LANGUAGE REQUIREMENTS OK'],
      positions: ['FA7'],
      sources: { etb: false, tts: true, redFlag: false },
    })
    expect(international.unread).toEqual([])
  })

  it('reads two duty periods', () => {
    expect(international.duties).toHaveLength(2)
    const [dp1, dp2] = international.duties
    expect(dp1).toMatchObject({
      value: 515,
      valueKind: 'GTR',
      pc: 0,
      pcCode: '',
      tl: 515,
      halfDays: { city: 'GRU', count: 6 },
      skdOnDuty: 620,
      skdOdl: 2325,
      actOnDuty: 578,
      actOdl: 2367,
      signIn: '1945/05',
      release: '0723/06',
    })
    expect(dp2).toMatchObject({
      value: 515,
      skdOnDuty: 620,
      actOnDuty: 623,
      signIn: '2250/07',
      release: '0713/08',
    })
    expect(dp2.halfDays).toBeUndefined()
    expect(international.expenses).toEqual([
      { key: 'EXP', value: 3568 },
      { key: 'I EXP', value: 3568 },
    ])
    expect(international.total).toEqual({
      kind: 'GTR',
      value: 1030,
      pc: 0,
      tl: 1030,
      ptl: 1030,
      tafb: 3568,
    })
  })

  it('checks the RIGs', () => {
    expect(checkRigs(international)).toEqual({
      flying: 1030,
      minDay: 600,
      dutyRig: 1030,
      tripRig: 1019,
      greatest: 1030,
      greatestName: 'flying',
      tl: 1030,
      diff: 0,
      sit: [],
      sitPay: 0,
    })
  })
})

describe('hss-deadhead.txt', () => {
  it('reads the header', () => {
    expect(deadhead).toMatchObject({
      seq: '5481',
      equipment: '320',
      flags: ['ORG SCH', 'LPAY'],
      languages: ['SP LANGUAGE REQUIREMENTS OK'],
      positions: ['FA3', 'FA1', 'FA4'],
    })
    expect(deadhead.unread).toEqual([])
  })

  it('reads three duty periods, with the deadhead leg and the half days', () => {
    expect(deadhead.duties).toHaveLength(3)
    const [dp1, dp2, dp3] = deadhead.duties
    expect(dp1).toMatchObject({
      value: 308,
      valueKind: 'SKD',
      pc: 0,
      tl: 308,
      halfDays: { city: 'SDQ', count: 3 },
      skdOnDuty: 577,
      skdOdl: 794,
      signIn: '0509/14',
      release: '1546/14',
    })
    expect(dp1.legs).toHaveLength(3)
    expect(dp1.legs.every((l) => l.kind === 'sked')).toBe(true)
    expect(dp2).toMatchObject({
      value: 152,
      valueKind: 'SKD',
      pc: 142,
      pcCode: 'D',
      tl: 294,
      halfDays: { city: 'STI', count: 2 },
      skdOnDuty: 532,
    })
    expect(dp2.legs[1]).toMatchObject({
      flight: '2910',
      deadhead: 'AA',
      fly: 142,
    })
    expect(dp2.legs[1].grd).toBeUndefined()
    expect(dp2.legs[0].grd).toBe(148)
    expect(dp3).toMatchObject({
      value: 146,
      pc: 152,
      pcCode: 'G',
      tl: 298,
      skdOnDuty: 236,
      signIn: '0618/16',
    })
    expect(deadhead.total).toEqual({
      kind: 'SKD',
      value: 606,
      pc: 294,
      tl: 900,
      ptl: 900,
      tafb: 3125,
    })
  })

  it('checks the RIGs', () => {
    expect(checkRigs(deadhead)).toEqual({
      flying: 748,
      minDay: 900,
      dutyRig: 748,
      tripRig: 892,
      greatest: 900,
      greatestName: 'minDay',
      tl: 900,
      diff: 0,
      sit: [],
      sitPay: 0,
    })
  })
})

describe('hss-cancelled.txt', () => {
  it('reads the header', () => {
    expect(cancelled).toMatchObject({
      seq: '3709',
      base: 'MIA',
      scope: 'INT',
      equipment: '737',
      positions: ['FA1', 'FA4'],
    })
    expect(cancelled.unread).toEqual([])
  })

  it('reads the cancelled legs and the pay lines', () => {
    expect(cancelled.duties).toHaveLength(1)
    const dp = cancelled.duties[0]
    expect(dp.legs).toHaveLength(6)
    expect(dp.legs[1]).toMatchObject({
      kind: 'act',
      fly: 104,
      gtr: 104,
      extra: 'AIR',
      cancelled: false,
    })
    expect(dp.legs[2]).toMatchObject({ kind: 'sked', cancelled: true, fly: 215 })
    expect(dp.legs[3]).toMatchObject({ kind: 'act', cancelled: true })
    expect(dp).toMatchObject({
      value: 104,
      valueKind: 'GTR',
      pc: 80,
      pcCode: 'E',
      tl: 184,
      skdOnDuty: 75,
      actOnDuty: 369,
      signIn: '1004/09',
      release: '1613/09',
    })
    expect(cancelled.expenses).toEqual([
      { key: 'TAXABLE EXP', value: 369 },
      { key: 'D EXP', value: 369 },
    ])
    expect(cancelled.total).toEqual({
      kind: 'GTR',
      value: 104,
      pc: 80,
      tl: 184,
      ptl: 184,
      tafb: 369,
    })
  })

  it('checks the RIGs', () => {
    expect(checkRigs(cancelled)).toEqual({
      flying: 104,
      minDay: 300,
      dutyRig: 184,
      tripRig: 105,
      greatest: 300,
      greatestName: 'minDay',
      tl: 184,
      diff: -116,
      sit: [],
      sitPay: 0,
    })
  })
})

describe('the four samples', () => {
  for (const [name, raw] of [
    ['domestic', domesticSample],
    ['international', internationalSample],
    ['deadhead', deadheadSample],
    ['cancelled', cancelledSample],
  ] as const) {
    it(`${name} keeps no name, employee number or language code`, () => {
      const json = JSON.stringify(parseHss(raw))
      for (const secret of ['SAMPLE', 'EMP NBR', '100000', '200000', '300000', ' FR'])
        expect(json).not.toContain(secret)
    })
  }
})

describe('parseHss', () => {
  const wrap = (row: string) =>
    [
      'SEQ  12 BASE DFW SEL 1234 ORG SCH DOM 777',
      row,
      'D/P GTR  2.00        P/C  0.00  TL  2.00',
      'SEQ GTR  2.00  P/C  0.00   TL  2.00  PTL  2.00  TAFB   2.00',
    ].join('\n')

  it('throws when the text is not an HSS', () => {
    expect(() => parseHss('hello')).toThrow('Not an HSS')
  })

  it('reads a sked row with a code', () => {
    const h = parseHss(wrap('SKB 31 91 2912 DFW 2046 LEX 2355 VE 2.09 6.09'))
    expect(h.unread).toEqual([])
    expect(h.duties[0].legs).toEqual([
      {
        kind: 'sked',
        day: 31,
        equipment: '91',
        flight: '2912',
        from: 'DFW',
        dep: '2046',
        to: 'LEX',
        arr: '2355',
        code: 'VE',
        deadhead: '',
        cancelled: false,
        fly: 129,
        grd: 369,
        extra: '',
      },
    ])
  })

  it('reads an act row with two glued numbers', () => {
    const h = parseHss(wrap('ACT 31 63 2912 DFW 2259 LEX 0157 VE 1.58 2.0918.44'))
    expect(h.unread).toEqual([])
    const leg = h.duties[0].legs[0]
    expect(leg).toMatchObject({
      kind: 'act',
      code: 'VE',
      fly: 118,
      gtr: 129,
      grd: 1124,
    })
  })

  it('reads a row with an M letter and a deadhead airline code', () => {
    const h = parseHss(wrap('SKB 31 45 596 PHL 1354 X CLT 1543 1.49AA 0.50'))
    expect(h.unread).toEqual([])
    const leg = h.duties[0].legs[0]
    expect(leg).toMatchObject({
      from: 'PHL',
      to: 'CLT',
      deadhead: 'AA',
      fly: 109,
      grd: 50,
    })
  })
})
