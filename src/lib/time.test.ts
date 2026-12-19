import { describe, expect, it } from 'vitest'
import { dayOffset, formatClock, formatDuration, parseClock, parseDuration } from './time'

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
