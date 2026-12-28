import { describe, expect, it } from 'vitest'
import { RATES } from '../payrate/rates'
import lineholder from '../../../tests/data/hi1-lineholder.txt?raw'
import portal from '../../../tests/data/hi1-portal.txt?raw'
import reserve from '../../../tests/data/hi1-reserve.txt?raw'
import training from '../../../tests/data/hi1-training.txt?raw'
import { parseHi1 } from './hi1'
import { estimatePay, monthOf, PER_DIEM } from './pay'

/** A graduation date that gives the 7th year in Dec 2026 and the 5th year in Oct 2024. */
const graduated = new Date(2020, 5, 1)

/** The HLDGTME row of the lineholder sample with another item name, at the same columns. */
function withItems(text: string, names: string[], hours = '4.00'): string {
  const line = text.split('\n').find((l) => l.includes('HLDGTME'))!
  const start = line.indexOf('HLDGTME')
  const end = line.indexOf('2.00')
  const rows = names.map(
    (n) => line.slice(0, start) + n.padEnd(end - start) + hours + line.slice(end + 4),
  )
  return text.replace(line, [line, ...rows].join('\n'))
}

const cents = (e: ReturnType<typeof estimatePay>, id: string) =>
  [...e!.pay, ...e!.perDiem].find((l) => l.id === id)?.cents

describe('the pay estimate', () => {
  it('uses the CBA 3.A rate and the CBA 4.A per diem of the month', () => {
    expect(RATES[6][2]).toBe(6267)
    expect(PER_DIEM[2]).toEqual([295, 350])
    expect(monthOf('31DEC26')).toEqual(new Date(2026, 11, 1))
    expect(monthOf('XX')).toBeNull()
  })

  it('a Lineholder month: PPROJ, boarding, holding and per diem', () => {
    const e = estimatePay(parseHi1(lineholder), graduated, 35)!
    expect(e.rate).toBe(6267)
    expect(e.year).toBe(7)
    expect(e.pay.map((l) => [l.label, l.detail])).toEqual([
      ['Credit pay (PPROJ)', '54:20 × $62.67'],
      ['Boarding pay', '9 flights × 35 min × half of $62.67'],
      ['Holding and ground time', '2:00 × $7.00'],
    ])
    // 54:20 = 3260 min × $62.67 / 60
    expect(cents(e, 'credit')).toBe(340507)
    // 9 × 35 = 315 min × $31.335 / 60
    expect(cents(e, 'boarding')).toBe(16451)
    // HLDGTME 2.00 (no H/G line on the FOS HI1) × $7.00
    expect(cents(e, 'holding')).toBe(1400)
    // D EXP 8.21 = 501 min × $2.95; I EXP 115.33 = 6933 min × $3.50
    expect(cents(e, 'd-exp')).toBe(2463)
    expect(cents(e, 'i-exp')).toBe(40443)
    expect(e.total).toBe(340507 + 16451 + 1400 + 2463 + 40443)
    // CBA 3.O: 37.5 hours on Wed 30 Dec, the rest on Fri 15 Jan.
    expect(e.advance).toEqual({ date: new Date(2026, 11, 30), cents: 235013 })
    expect(e.balance).toEqual({ date: new Date(2027, 0, 15), cents: e.total - 235013 })
  })

  it('the Crew Portal HI1 has an H/G line: holding comes from it, once', () => {
    const e = estimatePay(parseHi1(portal), graduated, 30)!
    expect(e.pay.filter((l) => l.id === 'holding')).toHaveLength(1)
    expect(cents(e, 'holding')).toBe(1400)
  })

  it('a Reserve below the guarantee is paid the adjusted guarantee', () => {
    const e = estimatePay(parseHi1(reserve), graduated, 35)!
    expect(e.year).toBe(5)
    expect(e.pay[0].label).toBe('Credit pay (Reserve guarantee)')
    expect(e.pay[0].detail).toBe('75:00 × $47.39')
    expect(e.pay[1].detail).toBe('1 flight × 35 min × half of $47.39')
  })

  it('hours flown on a Holiday Day pay 100% more', () => {
    const e = estimatePay(parseHi1(training), graduated, 35)!
    const holiday = e.pay.find((l) => l.id === 'holiday')!
    expect(holiday.detail).toBe('6:36 × $62.67: New Year’s Day')
    expect(holiday.cents).toBe(41362)
  })

  it('Red Flag, position premium, random tests, language and understaffing', () => {
    let text = withItems(lineholder, ['RED FLAG', 'PP 2.50', 'PP', 'RANDOM', 'RANDOM A'])
    text = text
      .replace('LANG -   0.00', 'LANG SP -   3.00')
      .replace('D EXP 8.21', 'U/S 2.30 D EXP 8.21')
    const e = estimatePay(parseHi1(text), graduated, 35)!
    expect(cents(e, 'red-flag')).toBe(25068) // 4:00 × $62.67
    const pp = e.pay.filter((l) => l.label === 'Position premium')
    expect(pp.map((l) => [l.detail, l.cents])).toEqual([
      ['4:00 × $2.50', 1000],
      ['4:00, rate not on the line', null],
    ])
    expect(cents(e, 'random')).toBe(3000) // 2 tests × $15.00
    expect(cents(e, 'speaker')).toBe(600) // 3:00 × $2.00
    expect(cents(e, 'understaffing')).toBe(2625) // 2:30 × $10.50
  })

  it('with no graduation date: no rate, but the per diem', () => {
    const e = estimatePay(parseHi1(lineholder), null, 35)!
    expect(e.rate).toBeNull()
    expect(e.pay[0]).toMatchObject({ detail: '54:20 × your rate', cents: null })
    expect(e.total).toBe(2463 + 40443 + 1400)
    expect(e.advance).toBeNull()
  })

  it('a paycheck on a weekend moves to a business day', () => {
    const e = estimatePay(parseHi1(lineholder.replace('31DEC26', '28FEB27')), graduated, 35)!
    // Sun 28 Feb 2027 → Fri 26 Feb; Mon 15 Mar stays.
    expect(e.advance!.date).toEqual(new Date(2027, 1, 26))
    expect(e.balance!.date).toEqual(new Date(2027, 2, 15))
  })

  it('a rate change in the month is reported', () => {
    // The 7th anniversary on 15 Dec 2026.
    expect(estimatePay(parseHi1(lineholder), new Date(2019, 11, 15), 35)!.rateChanges).toBe(true)
    expect(estimatePay(parseHi1(lineholder), graduated, 35)!.rateChanges).toBe(false)
  })
})
