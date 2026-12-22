import { describe, expect, it } from 'vitest'
import compensation from '../../../content/cba/3-compensation.md?raw'
import hours from '../../../content/cba/11-hours-of-service.md?raw'
import international from '../../../content/cba/14-international-flying.md?raw'
import { REF_PATTERN, resolveRef } from '../cba/format'
import { sections } from '../cba/data'
import { boardingPayCents, boardingRule, reportMinutes } from './calc'

describe('the boarding times', () => {
  it('are the APFA times, in the range of CBA 11.M and 14.F', () => {
    const cases: Array<[Parameters<typeof boardingRule>, number, number, number, string, string]> =
      [
        [['domestic', 'under161'], 35, 30, 35, hours, 'maximum of thirty-five (35) minutes'],
        [['domestic', 'seats161'], 40, 35, 40, hours, 'maximum of forty (40) minutes'],
        [['nipd', 'seats161'], 45, 45, 40, international, 'minimum of forty (40) minutes'],
        [['ipd', 'under161'], 50, 50, 45, international, 'fifty (50) minutes prior'],
      ]
    for (const [args, minutes, contract, limit, source, words] of cases) {
      const r = boardingRule(...args)
      expect([r.minutes, r.contract, r.limit], args.join()).toEqual([minutes, contract, limit])
      expect(Math.min(contract, limit) <= minutes && minutes <= Math.max(contract, limit)).toBe(
        true,
      )
      expect(source, words).toContain(words)
      const id = r.ref.replace('CBA ', '')
      expect(resolveRef(sections, id)?.id, r.ref).toBe(id)
      expect(new RegExp(REF_PATTERN.source).test(r.ref)).toBe(true)
    }
    // The 777 and 787 are in the 161 seats group: 40 minutes is also in the widebody range.
    expect(hours).toContain('widebody aircraft')
    expect(hours).toContain('maximum of forty-five (45) minutes')
  })
})

describe('report time', () => {
  it('is 1:15 before an IPD departure and 1:00 before others (CBA 11.N and 14.E)', () => {
    expect(international).toContain('one (1) hour and fifteen (15) minutes prior to scheduled')
    expect(hours).toContain('One (1) hour prior to the originally scheduled departure')
    expect(reportMinutes('ipd')).toBe(75)
    expect(reportMinutes('nipd')).toBe(60)
    expect(reportMinutes('domestic')).toBe(60)
  })
})

describe('boarding pay', () => {
  it('is half the hourly rate for each boarding minute (CBA 3.D.3)', () => {
    expect(compensation).toContain('one half the Flight Attendant’s rate of pay')
    // $62.67 an hour: 35 minutes at $31.335 an hour = $18.28.
    expect(boardingPayCents(6267, 35)).toBe(1828)
    expect(boardingPayCents(6267, 30)).toBe(1567)
    expect(boardingPayCents(9279, 50)).toBe(3866)
  })
})
