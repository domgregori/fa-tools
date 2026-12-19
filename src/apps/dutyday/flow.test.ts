import { describe, expect, it } from 'vitest'
import {
  asksLastLeg,
  kindChoices,
  lastLegFor,
  narrowChoice,
  narrowQuestions,
  restoreKind,
  tripName,
  typeFitsKind,
  type FlyingKind,
} from './flow'
import { tripRules, type TripType } from './rules'

describe('two-step trip type', () => {
  it('has 4 kinds in order', () => {
    expect(kindChoices.map((k) => k.kind)).toEqual(['domestic', 'nipd', 'ipd', 'mixed'])
  })

  it('maps each kind to the trip types of the decision tree', () => {
    const types = (k: FlyingKind) => narrowQuestions[k].choices.map((c) => c.type)
    expect(types('domestic')).toEqual(['domestic', 'odan'])
    expect(types('nipd')).toEqual(['intl-nr', 'intl-mr'])
    expect(types('ipd')).toEqual(['intl-nr', 'intl-lr', 'intl-xl'])
    expect(types('mixed')).toEqual(['intl-nr', 'intl-mr'])
  })

  it('reaches every trip type', () => {
    const reached = new Set(
      Object.values(narrowQuestions).flatMap((q) => q.choices.map((c) => c.type)),
    )
    expect([...reached].sort()).toEqual(tripRules.map((r) => r.type).sort())
  })

  it('a single 9:00 IPD leg is NR', () => {
    const c = narrowQuestions.ipd.choices.find((x) => x.label === 'Up to 12:00')
    expect(c?.type).toBe('intl-nr')
  })

  it('asks the last leg only for Mixed, and sets it for the other kinds', () => {
    expect(kindChoices.filter((k) => asksLastLeg(k.kind)).map((k) => k.kind)).toEqual(['mixed'])
    expect(lastLegFor('domestic', 'international')).toBe('domestic')
    expect(lastLegFor('nipd', 'domestic')).toBe('international')
    expect(lastLegFor('ipd', null)).toBe('international')
    expect(lastLegFor('mixed', 'domestic')).toBe('domestic')
    expect(lastLegFor('mixed', null)).toBe('international')
  })

  it('checks that a type fits a kind', () => {
    expect(typeFitsKind('ipd', 'intl-lr')).toBe(true)
    expect(typeFitsKind('nipd', 'intl-lr')).toBe(false)
    expect(typeFitsKind('domestic', 'intl-nr')).toBe(false)
    expect(narrowChoice('mixed', 'intl-mr')?.label).toBe('Yes')
    expect(narrowChoice('mixed', 'intl-xl')).toBeUndefined()
  })

  it('names the trip for the answer screen', () => {
    expect(tripName('domestic', 'odan', 'ODAN')).toBe('ODAN')
    expect(tripName('ipd', 'intl-lr', 'LR')).toBe('IPD · LR')
    expect(tripName('mixed', 'intl-mr', 'MR')).toBe('Mixed · MR')
  })

  it('restores the kind from answers saved by an older version', () => {
    const cases: [unknown, TripType | null, FlyingKind | null][] = [
      ['ipd', 'intl-nr', 'ipd'],
      ['nipd', null, 'nipd'],
      ['nipd', 'intl-xl', null], // does not fit: ask again
      ['bogus', 'intl-nr', null],
      [undefined, 'domestic', 'domestic'],
      [undefined, 'odan', 'domestic'],
      [undefined, 'intl-lr', 'ipd'],
      [undefined, 'intl-xl', 'ipd'],
      [undefined, 'intl-nr', null], // NR can be NIPD, IPD or Mixed
      [undefined, 'intl-mr', null],
      [undefined, null, null],
    ]
    for (const [kind, type, want] of cases) expect(restoreKind(kind, type)).toBe(want)
  })
})
