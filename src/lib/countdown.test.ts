import { describe, expect, it } from 'vitest'
import { countdown, nextTimeOfDay } from './countdown'

describe('countdown', () => {
  const to = '2026-12-21T13:20:00'
  const end = '2026-12-21T14:00:00'
  const at = (t: string) => new Date(`2026-12-21T${t}`)
  it('counts down to the event, rounded up to the minute', () => {
    expect(countdown(at('12:00:00'), to, end)).toEqual({
      label: 'Boarding in',
      value: '1h 20m',
      now: false,
    })
    expect(countdown(at('13:05:30'), to, end)).toEqual({
      label: 'Boarding in',
      value: '15m',
      now: false,
    })
    expect(countdown(at('13:19:59'), to, end)).toEqual({
      label: 'Boarding in',
      value: '1m',
      now: false,
    })
  })
  it('then counts down to the end, and stops after it', () => {
    expect(countdown(at('13:20:00'), to, end)).toEqual({
      label: 'Departs in',
      value: '40m',
      now: true,
    })
    expect(countdown(at('13:59:10'), to, end)).toEqual({
      label: 'Departs in',
      value: '1m',
      now: true,
    })
    expect(countdown(at('14:00:00'), to, end)).toBeNull()
    expect(countdown(at('12:00:00'), 'bad', end)).toBeNull()
  })
})

describe('nextTimeOfDay', () => {
  const now = new Date('2026-12-21T22:00:00')
  it('is later today, or tomorrow when the time has gone', () => {
    expect(nextTimeOfDay(now, 23 * 60 + 30)).toEqual(new Date('2026-12-21T23:30:00'))
    expect(nextTimeOfDay(now, 5 * 60 + 20)).toEqual(new Date('2026-12-22T05:20:00'))
    expect(nextTimeOfDay(now, 22 * 60)).toEqual(new Date('2026-12-22T22:00:00'))
  })
  it('takes a time before 00:00 (a departure just after midnight)', () => {
    expect(nextTimeOfDay(now, -20)).toEqual(new Date('2026-12-21T23:40:00'))
  })
})
