import { describe, expect, it } from 'vitest'
import cancelled from '../../../tests/data/hss-cancelled.txt?raw'
import deadhead from '../../../tests/data/hss-deadhead.txt?raw'
import domestic from '../../../tests/data/hss-domestic.txt?raw'
import international from '../../../tests/data/hss-international.txt?raw'
import { boardingLegs, IPD_AIRPORTS, legScope, NIPD_AIRPORTS } from './boarding'
import { parseHss } from './hss'

const legs = (text: string) =>
  boardingLegs(parseHss(text)).map(
    (l) => `${l.flight} ${l.from}-${l.to} ${l.scope} ${l.minutes}${l.sure ? '' : '?'}`,
  )

describe('boarding pay of an HSS', () => {
  it('the city lists do not overlap', () => {
    expect([...IPD_AIRPORTS].filter((c) => NIPD_AIRPORTS.has(c))).toEqual([])
  })

  it('finds the scope of a flight (CBA 14.B)', () => {
    expect(legScope('MIA', 'GRU', true)).toBe('IPD')
    expect(legScope('MIA', 'SDQ', false)).toBe('NIPD')
    expect(legScope('PHL', 'SJU', false)).toBe('NIPD')
    expect(legScope('DFW', 'HNL', false)).toBe('DOM')
    expect(legScope('DFW', 'HNL', true)).toBe('IPD')
    expect(legScope('MIA', 'CLT', true)).toBe('DOM')
  })

  it('a domestic 777 sequence: 35 minutes for each flight (CBA 11.M.3)', () => {
    expect(legs(domestic)).toEqual(['3184 MIA-CLT DOM 35', '574 CLT-MIA DOM 35'])
  })

  it('an IPD sequence: 50 minutes (CBA 14.F.1)', () => {
    expect(legs(international)).toEqual(['995 MIA-GRU IPD 50', '906 GRU-MIA IPD 50'])
  })

  it('NIPD flights: 45 minutes; a deadhead pays no boarding', () => {
    const l = legs(deadhead)
    expect(l.every((x) => x.includes(' NIPD 45'))).toBe(true)
    expect(l.some((x) => x.startsWith('2910 '))).toBe(false)
  })

  it('a cancelled flight is left out; a boarded return pays for its city', () => {
    // 1427 MIA-SVD boarded, returned to the gate (AIR), then cancelled (CBA 3.D.1.b).
    expect(legs(cancelled)).toEqual(['1427 MIA-MIA NIPD 45'])
  })
})
