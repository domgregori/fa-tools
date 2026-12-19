import { describe, expect, it } from 'vitest'
import { dayOffset, formatClock, parseClock } from '../../lib/time'
import {
  BREAK_COUNTS,
  calculateBreaks,
  DEFAULT_GAP,
  DEFAULT_SERVICE,
  type BreaksError,
  type BreaksInput,
  type BreaksResult,
} from './calc'

function minutes(clock: string): number {
  const parsed = parseClock(clock)
  if (parsed === null) throw new Error(`Bad clock in test table: ${clock}`)
  return parsed
}

function clockLabel(minute: number): string {
  const offset = dayOffset(minute)
  return offset === 0 ? formatClock(minute) : `${formatClock(minute)}+${offset}`
}

function expectOk(result: BreaksResult) {
  if (!result.ok) throw new Error(`Expected ok, got error: ${result.error}`)
  return result
}

interface OkRow {
  row: number
  start: string
  arrival: string
  breaks: number
  gap: number
  service: number
  breakLength: number
  slots: Array<[string, string]>
  serviceStart: string
  leftover: number
  available?: number
  crossesMidnight?: boolean
  arrivalAbsolute?: number
}

describe('calculateBreaks', () => {
  const okRows: OkRow[] = [
    {
      row: 1,
      start: '01:00',
      arrival: '09:00',
      breaks: 2,
      gap: 5,
      service: 80,
      breakLength: 195,
      slots: [
        ['01:00', '04:15'],
        ['04:20', '07:35'],
      ],
      serviceStart: '07:40',
      leftover: 0,
    },
    {
      row: 2,
      start: '01:00',
      arrival: '09:01',
      breaks: 2,
      gap: 5,
      service: 80,
      breakLength: 195,
      slots: [
        ['01:00', '04:15'],
        ['04:20', '07:35'],
      ],
      serviceStart: '07:40',
      leftover: 1,
    },
    {
      row: 3,
      start: '22:00',
      arrival: '06:00',
      breaks: 3,
      gap: 5,
      service: 80,
      breakLength: 128,
      slots: [
        ['22:00', '00:08+1'],
        ['00:13+1', '02:21+1'],
        ['02:26+1', '04:34+1'],
      ],
      serviceStart: '04:39+1',
      leftover: 1,
      available: 480,
      crossesMidnight: true,
      arrivalAbsolute: 1800,
    },
    {
      row: 4,
      start: '13:30',
      arrival: '23:45',
      breaks: 4,
      gap: 10,
      service: 90,
      breakLength: 121,
      slots: [
        ['13:30', '15:31'],
        ['15:41', '17:42'],
        ['17:52', '19:53'],
        ['20:03', '22:04'],
      ],
      serviceStart: '22:14',
      leftover: 1,
      available: 615,
      crossesMidnight: false,
    },
    {
      row: 5,
      start: '01:00',
      arrival: '03:00',
      breaks: 2,
      gap: 5,
      service: 80,
      breakLength: 15,
      slots: [
        ['01:00', '01:15'],
        ['01:20', '01:35'],
      ],
      serviceStart: '01:40',
      leftover: 0,
    },
    {
      row: 6,
      start: '05:00',
      arrival: '05:00',
      breaks: 2,
      gap: DEFAULT_GAP,
      service: DEFAULT_SERVICE,
      breakLength: 675,
      slots: [
        ['05:00', '16:15'],
        ['16:20', '03:35+1'],
      ],
      serviceStart: '03:40+1',
      leftover: 0,
      available: 1440,
      crossesMidnight: true,
      arrivalAbsolute: 1740,
    },
  ]

  it.each(okRows)('row $row: $start to $arrival, $breaks breaks', (row) => {
    const result = expectOk(
      calculateBreaks({
        breaks: row.breaks,
        start: minutes(row.start),
        gap: row.gap,
        arrival: minutes(row.arrival),
        service: row.service,
      }),
    )

    expect(result.breakLength).toBe(row.breakLength)
    expect(result.breaks.map((b) => b.n)).toEqual(
      Array.from({ length: row.breaks }, (_, index) => index + 1),
    )
    expect(result.breaks.map((b) => [clockLabel(b.start), clockLabel(b.end)])).toEqual(row.slots)
    expect(clockLabel(result.serviceStart)).toBe(row.serviceStart)
    expect(result.serviceLength).toBe(row.service + row.leftover)
    expect(result.leftover).toBe(row.leftover)
    expect(result.gap).toBe(row.gap)
    if (row.available !== undefined) expect(result.available).toBe(row.available)
    if (row.crossesMidnight !== undefined) expect(result.crossesMidnight).toBe(row.crossesMidnight)
    if (row.arrivalAbsolute !== undefined) expect(result.arrival).toBe(row.arrivalAbsolute)

    // Invariants that must hold for every successful calculation.
    expect(result.serviceStart + result.serviceLength).toBe(result.arrival)
    const lengths = result.breaks.map((b) => b.end - b.start)
    expect(lengths.every((length) => length === result.breakLength)).toBe(true)
  })

  const errorRows: Array<{
    row: number
    label: string
    input: Partial<BreaksInput>
    error: BreaksError
  }> = [
    {
      row: 7,
      label: 'flight too short for the breaks',
      input: { breaks: 2, start: minutes('01:00'), gap: 5, arrival: minutes('02:30'), service: 80 },
      error: 'no-time',
    },
    {
      row: 8,
      label: 'breaks 5',
      input: { breaks: 5, start: minutes('01:00'), gap: 5, arrival: minutes('09:00'), service: 80 },
      error: 'bad-breaks',
    },
    {
      row: 9,
      label: 'start 1440',
      input: { breaks: 2, start: 1440, gap: 5, arrival: minutes('09:00'), service: 80 },
      error: 'bad-input',
    },
    {
      row: 10,
      label: 'gap -1',
      input: {
        breaks: 2,
        start: minutes('01:00'),
        gap: -1,
        arrival: minutes('09:00'),
        service: 80,
      },
      error: 'bad-input',
    },
    {
      row: 11,
      label: 'service 1.5',
      input: {
        breaks: 2,
        start: minutes('01:00'),
        gap: 5,
        arrival: minutes('09:00'),
        service: 1.5,
      },
      error: 'bad-input',
    },
  ]

  it.each(errorRows)('row $row: $label -> $error', (row) => {
    const input: BreaksInput = {
      breaks: 2,
      start: minutes('01:00'),
      gap: 5,
      arrival: minutes('09:00'),
      service: 80,
      ...row.input,
    }
    expect(calculateBreaks(input)).toEqual({ ok: false, error: row.error })
  })

  it('checks bad-breaks before bad-input', () => {
    expect(calculateBreaks({ breaks: 5, start: 1440, gap: -1, arrival: -1, service: 1.5 })).toEqual(
      {
        ok: false,
        error: 'bad-breaks',
      },
    )
  })

  it('exports the defaults and break counts', () => {
    expect(DEFAULT_GAP).toBe(5)
    expect(DEFAULT_SERVICE).toBe(80)
    expect(BREAK_COUNTS).toEqual([2, 3, 4])
  })
})
