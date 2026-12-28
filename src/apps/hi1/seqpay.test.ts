import { describe, expect, it } from 'vitest'
import cancelled from '../../../tests/data/hss-cancelled.txt?raw'
import deadhead from '../../../tests/data/hss-deadhead.txt?raw'
import domestic from '../../../tests/data/hss-domestic.txt?raw'
import international from '../../../tests/data/hss-international.txt?raw'
import { boardingLegs } from './boarding'
import { checkRigs, parseHss } from './hss'
import { seqPay } from './seqpay'

/** 7th year from Oct 1, 2026 (CBA 3.A), column 2 for the per diem (CBA 4.A). */
const RATE = 6267
const pay = (text: string, rate: number | null = RATE) => {
  const h = parseHss(text)
  const s = seqPay(h, rate, 2, boardingLegs(h), checkRigs(h))!
  return { ...s, lines: [...s.pay, ...s.perDiem].map((l) => [l.label, l.detail, l.cents]) }
}

describe('the pay of one HSS sequence', () => {
  it('domestic: PTL, boarding, Sit RIG and per diem', () => {
    const s = pay(domestic)
    expect(s.lines).toEqual([
      ['Credit pay (PTL)', '5:00 × $62.67', 31335], // 300 min × $62.67 / 60
      ['Boarding pay', '1:10 × half of $62.67', 3656], // 2 × 35 min
      ['Sit RIG', '0:14 × $62.67', 1462],
      ['Domestic per diem', '8:21 × $2.95', 2463],
    ])
    expect(s.total).toBe(31335 + 3656 + 1462 + 2463)
  })

  it('IPD: $3.75 an hour for every segment (CBA 3.G.1 and 3)', () => {
    expect(pay(international).lines).toEqual([
      ['Credit pay (PTL)', '17:10 × $62.67', 107584],
      ['Boarding pay', '1:40 × half of $62.67', 5223], // 2 × 50 min
      ['International pay (IPD)', '16:11 × $3.75', 6069], // ACT 7:58 + 8:13
      ['International per diem', '59:28 × $3.50', 20813],
    ])
  })

  it('NIPD: $3.00 an hour on NIPD flights, not the deadhead; per diem from TAFB', () => {
    expect(pay(deadhead).lines).toEqual([
      ['Credit pay (PTL)', '15:00 × $62.67', 94005],
      ['Boarding pay', '3:45 × half of $62.67', 11751], // 5 × 45 min
      // 1:21 + 1:19 + 2:28 + 2:32 + 2:26; AA 2910 is a deadhead
      ['International pay (NIPD)', '10:06 × $3.00', 3030],
      ['International per diem (from TAFB)', '52:05 × $3.50', 18229],
    ])
  })

  it('a boarded return to the gate is an NIPD flight to SVD', () => {
    expect(pay(cancelled).lines).toEqual([
      ['Credit pay (PTL)', '3:04 × $62.67', 19219],
      ['Boarding pay', '0:45 × half of $62.67', 2350],
      ['International pay (NIPD)', '1:44 × $3.00', 520],
      ['Domestic per diem', '6:09 × $2.95', 1814],
    ])
  })

  it('with no rate: only the fixed amounts count', () => {
    const s = pay(domestic, null)
    expect(s.pay[0].cents).toBeNull()
    expect(s.total).toBe(2463)
  })
})
