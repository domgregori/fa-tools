import { describe, expect, it } from 'vitest'
import {
  dayOffset,
  digitsToHM,
  formatClock,
  formatDuration,
  formatHM,
  formatWhen,
  parseClock,
  parseDuration,
  parseHM,
} from './time'

describe('parseClock', () => {
  it.each([
    ['06:00', 360],
    ['6:00', 360],
    ['0600', 360],
    ['600', 360],
    ['06', 360],
    ['6', 360],
    [' 06:00 ', 360],
    ['0:00', 0],
    ['23:59', 1439],
    ['00', 0],
    ['0', 0],
    ['12:34', 754],
    ['1234', 754],
    ['1:05', 65],
    ['105', 65],
  ])('parses %s as %i', (text, expected) => {
    expect(parseClock(text)).toBe(expected)
  })

  it.each([
    '24:00',
    '2400',
    '12:60',
    '',
    '   ',
    'ab',
    '1:2',
    '12345',
    '-1',
    '25',
    '24',
    '1:5',
    '123:45',
    '12:345',
    '1.5',
    '+1',
    '1 2',
  ])('rejects %j', (text) => {
    expect(parseClock(text)).toBeNull()
  })
})

describe('parseDuration', () => {
  it.each([
    ['3:10', 190],
    ['310', 190],
    ['0310', 190],
    ['3', 180],
    ['0:45', 45],
    ['045', 45],
    ['23:59', 1439],
    ['0', 0],
    [' 3:10 ', 190],
  ])('parses %s as %i minutes', (text, expected) => {
    expect(parseDuration(text)).toBe(expected)
  })

  it.each(['24:00', '2400', '12:60', '', 'ab', '1:2', '12345', '-1', '2460'])(
    'rejects %j',
    (text) => {
      expect(parseDuration(text)).toBeNull()
    },
  )
})

describe('formatClock', () => {
  it('formats a time of day with a leading zero hour', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(1055)).toBe('17:35')
    expect(formatClock(1515)).toBe('01:15')
    expect(formatClock(1439)).toBe('23:59')
  })

  it('wraps any integer, including negatives', () => {
    expect(formatClock(1440)).toBe('00:00')
    expect(formatClock(2880)).toBe('00:00')
    expect(formatClock(-15)).toBe('23:45')
    expect(formatClock(-1440)).toBe('00:00')
  })
})

describe('formatDuration', () => {
  it('formats hours and minutes without a leading zero on hours', () => {
    expect(formatDuration(190)).toBe('3:10')
    expect(formatDuration(900)).toBe('15:00')
    expect(formatDuration(15)).toBe('0:15')
    expect(formatDuration(0)).toBe('0:00')
  })
})

describe('dayOffset', () => {
  it('counts whole days past 00:00 of the sign-in day', () => {
    expect(dayOffset(1055)).toBe(0)
    expect(dayOffset(1515)).toBe(1)
    expect(dayOffset(2880)).toBe(2)
    expect(dayOffset(-15)).toBe(-1)
  })
})

describe('hours and minutes with units', () => {
  it('formats minutes', () => {
    expect(formatHM(80)).toBe('1h 20m')
    expect(formatHM(45)).toBe('45m')
    expect(formatHM(120)).toBe('2h 00m')
    expect(formatHM(0)).toBe('0m')
  })

  it('shows typed digits with units', () => {
    expect(digitsToHM('')).toBe('')
    expect(digitsToHM('1')).toBe('1m')
    expect(digitsToHM('12')).toBe('12m')
    expect(digitsToHM('120')).toBe('1h 20m')
    expect(digitsToHM('1030')).toBe('10h 30m')
  })

  it('parses every form', () => {
    expect(parseHM('1h 20m')).toBe(80)
    expect(parseHM('1h20m')).toBe(80)
    expect(parseHM('2h')).toBe(120)
    expect(parseHM('45m')).toBe(45)
    expect(parseHM('80m')).toBe(80)
    expect(parseHM('1:20')).toBe(80)
    expect(parseHM('120')).toBe(80)
  })

  it('refuses bad values', () => {
    expect(parseHM('1h 90m')).toBeNull()
    expect(parseHM('')).toBeNull()
    expect(parseHM('h')).toBeNull()
    expect(parseHM('abc')).toBeNull()
  })

  it('round-trips the digits as typed', () => {
    for (const d of ['5', '45', '120', '205', '1030']) {
      expect(parseHM(digitsToHM(d))).toBe(parseHM(d.length <= 2 ? `${d}m` : d))
    }
  })
})

describe('formatWhen', () => {
  const now = new Date(2026, 11, 19, 18, 42)
  it('says today and yesterday', () => {
    expect(formatWhen(new Date(2026, 11, 19, 7, 5), now)).toBe('today at 07:05')
    expect(formatWhen(new Date(2026, 11, 18, 23, 59), now)).toBe('yesterday at 23:59')
  })
  it('gives the date for older answers, and the year when it differs', () => {
    expect(formatWhen(new Date(2026, 11, 17, 6, 0), now, 'en-US')).toBe('Thu, Dec 17 at 06:00')
    expect(formatWhen(new Date(2025, 11, 30, 6, 0), now, 'en-US')).toBe(
      'Tue, Dec 30, 2025 at 06:00',
    )
  })
  it('counts calendar days across the month end', () => {
    expect(formatWhen(new Date(2026, 10, 30, 22, 0), new Date(2026, 11, 1, 1, 0))).toBe(
      'yesterday at 22:00',
    )
  })
})
