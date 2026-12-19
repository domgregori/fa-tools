import { describe, expect, it } from 'vitest'
import { parseClock } from '../../lib/time'
import { calculate, type DutydayInput, type DutydayResult } from './calc'
import { findTripRule, tripRules, type TripType } from './rules'

function input(overrides: Partial<DutydayInput> & { tripType: TripType }): DutydayInput {
  return {
    signIn: 0,
    hbtOffset: 0,
    lastLeg: 'domestic',
    lastLegBlock: 0,
    departure: 0,
    fuelLanding: false,
    ...overrides,
  }
}

function expectOk(result: DutydayResult) {
  if (!result.ok) throw new Error(`Expected ok, got error: ${result.message}`)
  return result
}

describe('calculate', () => {
  const rows: Array<{
    row: number
    tripType: TripType
    signIn: string
    overrides: Partial<DutydayInput>
    clock: string
    dayOffset: number
  }> = [
    {
      row: 1,
      tripType: 'domestic',
      signIn: '06:00',
      overrides: { lastLegBlock: 190 },
      clock: '17:35',
      dayOffset: 0,
    },
    {
      row: 2,
      tripType: 'domestic',
      signIn: '16:59',
      overrides: { lastLegBlock: 120 },
      clock: '05:44',
      dayOffset: 1,
    },
    {
      row: 3,
      tripType: 'domestic',
      signIn: '17:00',
      overrides: { lastLegBlock: 120 },
      clock: '03:45',
      dayOffset: 1,
    },
    {
      row: 4,
      tripType: 'domestic',
      signIn: '22:59',
      overrides: { lastLegBlock: 90 },
      clock: '10:14',
      dayOffset: 1,
    },
    {
      row: 5,
      tripType: 'domestic',
      signIn: '23:00',
      overrides: { lastLegBlock: 60 },
      clock: '09:45',
      dayOffset: 1,
    },
    {
      row: 6,
      tripType: 'domestic',
      signIn: '04:59',
      overrides: { lastLegBlock: 120 },
      clock: '14:44',
      dayOffset: 0,
    },
    {
      row: 7,
      tripType: 'domestic',
      signIn: '05:00',
      overrides: { lastLegBlock: 120 },
      clock: '17:45',
      dayOffset: 0,
    },
    {
      row: 8,
      tripType: 'domestic',
      signIn: '16:30',
      overrides: { lastLegBlock: 120, hbtOffset: -60 },
      clock: '03:15',
      dayOffset: 1,
    },
    {
      row: 9,
      tripType: 'domestic',
      signIn: '17:30',
      overrides: { lastLegBlock: 120, hbtOffset: 60 },
      clock: '06:15',
      dayOffset: 1,
    },
    {
      row: 10,
      tripType: 'domestic',
      signIn: '06:00',
      overrides: { lastLegBlock: 120, lastLeg: 'international' },
      clock: '18:45',
      dayOffset: 0,
    },
    {
      row: 11,
      tripType: 'domestic-long',
      signIn: '06:00',
      overrides: { lastLegBlock: 285 },
      clock: '16:00',
      dayOffset: 0,
    },
    {
      row: 12,
      tripType: 'domestic-long',
      signIn: '23:00',
      overrides: { lastLegBlock: 270 },
      clock: '09:15',
      dayOffset: 1,
    },
    {
      row: 13,
      tripType: 'odan',
      signIn: '22:00',
      overrides: { lastLegBlock: 135 },
      clock: '10:30',
      dayOffset: 1,
    },
    {
      row: 14,
      tripType: 'odan',
      signIn: '22:00',
      overrides: { lastLegBlock: 135, lastLeg: 'international' },
      clock: '10:15',
      dayOffset: 1,
    },
    {
      row: 15,
      tripType: 'intl-nr',
      signIn: '08:00',
      overrides: { lastLegBlock: 570, lastLeg: 'international' },
      clock: '14:00',
      dayOffset: 0,
    },
    {
      row: 16,
      tripType: 'intl-nr',
      signIn: '08:00',
      overrides: { lastLegBlock: 120 },
      clock: '21:45',
      dayOffset: 0,
    },
    {
      row: 17,
      tripType: 'intl-mr',
      signIn: '07:00',
      overrides: { lastLegBlock: 600, lastLeg: 'international' },
      clock: '13:30',
      dayOffset: 0,
    },
    {
      row: 18,
      tripType: 'intl-mr',
      signIn: '07:00',
      overrides: { lastLegBlock: 600, lastLeg: 'international', fuelLanding: true },
      clock: '14:30',
      dayOffset: 0,
    },
    {
      row: 19,
      tripType: 'intl-lr',
      signIn: '10:00',
      overrides: { lastLegBlock: 810, lastLeg: 'international' },
      clock: '14:00',
      dayOffset: 0,
    },
    {
      row: 20,
      tripType: 'intl-xl',
      signIn: '—',
      overrides: { departure: 1335 },
      clock: '01:15',
      dayOffset: 1,
    },
    {
      row: 21,
      tripType: 'intl-xl',
      signIn: '—',
      overrides: { departure: 580 },
      clock: '12:40',
      dayOffset: 0,
    },
  ]

  it.each(rows)('row $row: $tripType -> $clock (day $dayOffset)', (row) => {
    const signIn = row.signIn === '—' ? 0 : parseClock(row.signIn)
    expect(signIn).not.toBeNull()
    const result = expectOk(
      calculate(input({ tripType: row.tripType, signIn: signIn ?? 0, ...row.overrides })),
    )
    expect(result.clock).toBe(row.clock)
    expect(result.dayOffset).toBe(row.dayOffset)
  })

  it('row 22: block too long for the duty limit is an error', () => {
    const result = calculate(input({ tripType: 'domestic', signIn: 360, lastLegBlock: 900 }))
    expect(result).toEqual({
      ok: false,
      error: 'block-too-long',
      message: 'The last leg is too long for this duty limit. Check the block time.',
    })
  })

  it('row 1 returns exactly the 7 steps with their values and refs', () => {
    const result = expectOk(
      calculate(input({ tripType: 'domestic', signIn: 360, lastLegBlock: 190 })),
    )
    expect(result.steps.map((s) => s.value)).toEqual([
      '06:00',
      '15:00',
      '21:00',
      '0:15',
      '20:45',
      '3:10',
      '17:35',
    ])
    expect(result.steps.map((s) => s.op)).toEqual(['', '+', '=', '−', '=', '−', '='])
    expect(result.steps[1].ref).toBe('CBA 11.F.1, sign-in 0500–1659 HBT')
    expect(result.steps[3].ref).toBe('CBA 11.N.4')
    expect(result.steps[1].label).toBe('On-duty limit (Domestic)')
    expect(result.maxDuty).toBe(900)
    expect(result.doorCloseBy).toBe(1055)
  })

  it('row 15 uses CBA 14.E for the release', () => {
    const result = expectOk(
      calculate(
        input({
          tripType: 'intl-nr',
          signIn: 480,
          lastLegBlock: 570,
          lastLeg: 'international',
        }),
      ),
    )
    expect(result.steps[3].ref).toBe('CBA 14.E')
    expect(result.steps[3].value).toBe('0:30')
  })

  it('row 18 uses CBA 14.D.2.b as the on-duty max ref', () => {
    const result = expectOk(
      calculate(
        input({
          tripType: 'intl-mr',
          signIn: 420,
          lastLegBlock: 600,
          lastLeg: 'international',
          fuelLanding: true,
        }),
      ),
    )
    expect(result.steps[1].ref).toBe('CBA 14.D.2.b')
    expect(result.maxDuty).toBe(1080)
  })

  it('row 20 returns 3 steps for intl-xl', () => {
    const result = expectOk(calculate(input({ tripType: 'intl-xl', departure: 1335 })))
    expect(result.steps).toHaveLength(3)
    expect(result.steps.map((s) => s.value)).toEqual(['22:15', '3:00', '01:15'])
    expect(result.steps[1].ref).toBe('CBA 14.D.4')
    expect(result.maxDuty).toBe(180)
    expect(result.notes).toEqual([])
  })

  it('adds the domestic VE note but no VE note for domestic-long or odan', () => {
    const domestic = expectOk(
      calculate(input({ tripType: 'domestic', signIn: 360, lastLegBlock: 190 })),
    )
    expect(domestic.notes).toContain(
      'Crew Scheduling can offer a voluntary extension (VE) of up to 4:00, only electronically. You can say no. (CBA 11.O.1)',
    )
    for (const tripType of ['domestic-long', 'odan'] as const) {
      const result = expectOk(calculate(input({ tripType, signIn: 360, lastLegBlock: 120 })))
      expect(result.notes.some((n) => n.includes('voluntary extension'))).toBe(false)
    }
  })

  it('row 8 adds the HBT note with 17:30 HBT', () => {
    const result = expectOk(
      calculate(input({ tripType: 'domestic', signIn: 990, lastLegBlock: 120, hbtOffset: -60 })),
    )
    expect(result.notes).toContain(
      'The limit uses your sign-in time in home base time (17:30 HBT). (CBA 11.F.2)',
    )
  })

  it('adds no HBT note when signing in at home base', () => {
    const result = expectOk(
      calculate(input({ tripType: 'domestic', signIn: 360, lastLegBlock: 190 })),
    )
    expect(result.notes.some((n) => n.includes('home base time'))).toBe(false)
  })

  it('MR without fuel landing has both MR notes, and with fuel landing only the 200% note', () => {
    const withoutFuel = expectOk(
      calculate(
        input({ tripType: 'intl-mr', signIn: 420, lastLegBlock: 600, lastLeg: 'international' }),
      ),
    )
    expect(withoutFuel.notes).toEqual([
      'Over 16:00 on duty in actual operations pays 200%. (CBA 14.D.2.a)',
      'An operational fuel landing changes the limit to 18:00. (CBA 14.D.2.b)',
    ])
    const withFuel = expectOk(
      calculate(
        input({
          tripType: 'intl-mr',
          signIn: 420,
          lastLegBlock: 600,
          lastLeg: 'international',
          fuelLanding: true,
        }),
      ),
    )
    expect(withFuel.notes).toEqual([
      'Over 16:00 on duty in actual operations pays 200%. (CBA 14.D.2.a)',
    ])
  })

  it('adds the VE notes for intl-nr and intl-lr', () => {
    const nr = expectOk(
      calculate(
        input({ tripType: 'intl-nr', signIn: 480, lastLegBlock: 570, lastLeg: 'international' }),
      ),
    )
    expect(nr.notes).toEqual([
      'Crew Scheduling can offer a voluntary extension (VE) up to 20:00 on duty, only electronically. You can say no. (CBA 14.D.1.b)',
    ])
    const lr = expectOk(
      calculate(
        input({ tripType: 'intl-lr', signIn: 600, lastLegBlock: 810, lastLeg: 'international' }),
      ),
    )
    expect(lr.notes).toEqual([
      'Crew Scheduling can offer a voluntary extension (VE) up to 19:00 on duty, only electronically. You can say no. (CBA 14.D.3.b)',
    ])
  })
})

describe('trip rules', () => {
  it('has exactly 7 trip rules in order', () => {
    expect(tripRules.map((r) => r.type)).toEqual([
      'domestic',
      'domestic-long',
      'odan',
      'intl-nr',
      'intl-mr',
      'intl-lr',
      'intl-xl',
    ])
  })

  it('every trip rule has a non-empty label, short, description and maxRef', () => {
    for (const rule of tripRules) {
      expect(rule.label.trim()).not.toBe('')
      expect(rule.short.trim()).not.toBe('')
      expect(rule.description.trim()).not.toBe('')
      expect(rule.maxRef.trim()).not.toBe('')
    }
  })

  it('findTripRule works for all 7 types', () => {
    for (const rule of tripRules) {
      expect(findTripRule(rule.type)).toBe(rule)
    }
  })
})
