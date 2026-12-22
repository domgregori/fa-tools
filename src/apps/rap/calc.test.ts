import { describe, expect, it } from 'vitest'
import reserve from '../../../content/cba/12-reserve-duty.md?raw'
import { checkIn, checkTrip, rapWindow, type RapInput, callOut, CO_TERMINAL_BASES } from './calc'

const hm = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const base: RapInput = { start: hm('07:00'), release: null, lastDay: false, flexAfter: false }

describe('the RAP window (CBA 12.G.2)', () => {
  it('is 12 hours, and a sequence may report up to 2 hours after it ends', () => {
    expect(reserve).toContain('The availability window for each RAP shall be twelve (12) hours')
    expect(reserve).toContain('no later than two (2) hours after the end of the RAP')
    const r = rapWindow(base)
    expect([r.start, r.end, r.available, r.latestReport]).toEqual([
      hm('07:00'),
      hm('19:00'),
      hm('07:00'),
      hm('21:00'),
    ])
    expect(r.rest).toBeNull()
  })

  it('ends by 23:59 on the last day of Reserve; with a Flex Day the sign-in is by 23:59', () => {
    expect(reserve).toContain('no later than 2359 HBT of their last day of availability')
    expect(reserve).toContain('sign-in on or before 2359 HBT on the last day of Reserve')
    const d = { ...base, start: hm('14:00') }
    expect(rapWindow(d).end).toBe(hm('14:00') + 720) // 02:00 the next day
    const last = rapWindow({ ...d, lastDay: true })
    expect([last.end, last.latestReport]).toEqual([hm('23:59'), hm('23:59') + 120])
    const flex = rapWindow({ ...base, flexAfter: true, start: hm('12:00') })
    expect([flex.end, flex.latestReport]).toEqual([hm('23:59'), hm('23:59')])
    expect(checkTrip(flex, hm('23:59'), true).ok).toBe(true)
    // RAP 13:00: with a Flex Day after it, a 00:30 sign-in is too late, also inside 2 hours.
    const late = rapWindow({ ...base, start: hm('13:00'), flexAfter: true })
    expect(checkTrip(late, hm('00:30'), true)).toMatchObject({ ok: false, why: 'flex' })
    expect(checkTrip(rapWindow({ ...base, flexAfter: true }), hm('20:00'), true).ok).toBe(true)
  })

  it('the contract example: RAP 0300-1500 cannot be given a check-in at 1705', () => {
    expect(reserve).toContain('the PHX-LAX known departure time was 1805')
    const r = rapWindow({ ...base, start: hm('03:00') })
    expect(r.end).toBe(hm('15:00'))
    expect(checkIn(false)).toBe(60)
    expect(checkIn(true)).toBe(75)
    expect(reserve).toContain('one (1) hour for Domestic or NIPD, or one (1) hour and fifteen (15)')
    expect(checkTrip(r, hm('18:05') - checkIn(false), false)).toEqual({
      ok: false,
      report: hm('17:05'),
      why: 'late',
    })
    expect(checkTrip(r, hm('17:00'), false)).toEqual({ ok: true, report: hm('17:00') })
    expect(checkTrip(r, hm('02:30'), false)).toMatchObject({ ok: false, why: 'early' })
  })
})

describe('a published RAP end', () => {
  it('is used in place of start + 12 hours', () => {
    // CLT RAP A 0001-1200, LGA RAP C 1200-2400 on the last day of Reserve.
    expect(rapWindow({ ...base, start: 1, end: 720 }).latestReport).toBe(840)
    expect(rapWindow({ ...base, start: 720, end: 1440, lastDay: true }).end).toBe(hm('23:59'))
  })
})

describe('rest before the RAP (CBA 12.E)', () => {
  it('is 12 hours, with no calls for the first 8:30', () => {
    expect(reserve).toContain('no less than twelve (12) hours rest')
    expect(reserve).toContain('for the first eight (8) and thirty (30) minutes')
    // Released 21:30 the day before a 07:00 RAP: the rest ends 09:30.
    const r = rapWindow({ ...base, release: hm('21:30') })
    expect(r.rest).toEqual({
      release: hm('21:30') - 1440,
      end: hm('09:30'),
      noCallsUntil: hm('06:00'),
    })
    expect(r.available).toBe(hm('09:31'))
    expect(checkTrip(r, hm('09:30'), false)).toMatchObject({ ok: false, why: 'rest' })
    expect(checkTrip(r, hm('09:31'), false).ok).toBe(true)
  })

  it('the contract example: rest ends 0800, RAP A 0700: available 0801, the end stays 1900', () => {
    expect(reserve).toContain('The Reserve will be available on their RAP A at 0801')
    const r = rapWindow({ ...base, release: hm('20:00') })
    expect([r.available, r.end, r.nextRap]).toEqual([hm('08:01'), hm('19:00'), false])
  })

  it('changes nothing when the rest ends before the RAP starts', () => {
    const r = rapWindow({ ...base, release: hm('18:00') })
    expect([r.rest?.end, r.available]).toEqual([hm('06:00'), hm('07:00')])
  })

  it('goes to the next full RAP when the rest ends after this one', () => {
    const r = rapWindow({ ...base, start: hm('14:00'), release: hm('13:00') })
    expect(r.rest?.end).toBe(hm('13:00') + 720)
    expect(r.nextRap).toBe(false)
    expect(
      rapWindow({ ...base, start: hm('12:00'), release: hm('11:59'), lastDay: true }).nextRap,
    ).toBe(true)
  })
})

describe('minimum call out (CBA 12.H.1)', () => {
  it('is 2 hours, and 3 hours at a co-terminal base', () => {
    expect(reserve).toContain('report within two (2) hours from the time they are notified')
    expect(reserve).toContain(
      'Reserve Flight Attendants at co-terminals shall be provided three (3) hours call out',
    )
    expect(callOut(false)).toBe(120)
    expect(callOut(true)).toBe(180)
    expect([...CO_TERMINAL_BASES]).toEqual(['DCA', 'LAX', 'LGA', 'MIA'])
    expect(CO_TERMINAL_BASES.includes('DFW')).toBe(false)
  })
})
