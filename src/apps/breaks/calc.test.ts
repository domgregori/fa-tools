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

describe('calculateBreaks, rounded to 5 minutes', () => {
  const base = { breaks: 3, gap: 5, service: 80 }

  function rounded(input: Omit<BreaksInput, 'round5'>) {
    return expectOk(calculateBreaks({ ...input, round5: true }))
  }

  /** Every break start and end, and the service start, as clock labels. */
  function times(r: ReturnType<typeof rounded>): string[] {
    return [...r.breaks.flatMap((b) => [b.start, b.end]), r.serviceStart].map(clockLabel)
  }

  it('starts on the next 5-minute mark and keeps every time on 0 or 5', () => {
    const r = rounded({ ...base, start: minutes('22:13'), arrival: minutes('06:47') })
    expect(r.startShift).toBe(2)
    expect(r.rounded).toBe(true)
    // 22:15 to 06:47 = 8:32; − 1:20 service − 3 × 5 = 6:57; ÷ 3 = 2:19 → 2:15 each.
    expect(r.breakLength).toBe(135)
    expect(times(r)).toEqual([
      '22:15',
      '00:30+1',
      '00:35+1',
      '02:50+1',
      '02:55+1',
      '05:10+1',
      '05:15+1',
    ])
    // The 12 extra minutes go to follow-on service (05:15 to 06:47 = 1:32).
    expect(r.leftover).toBe(12)
    expect(r.serviceLength).toBe(92)
  })

  it('rounds the time between breaks up to a multiple of 5', () => {
    const r = rounded({ ...base, gap: 7, start: minutes('01:00'), arrival: minutes('09:00') })
    expect(r.gap).toBe(10)
    for (const t of [...r.breaks.flatMap((b) => [b.start, b.end]), r.serviceStart]) {
      expect(t % 5).toBe(0)
    }
  })

  it('changes nothing when the times are already on 5-minute marks and divide evenly', () => {
    const input = { ...base, start: minutes('22:00'), arrival: minutes('06:35') }
    const plain = expectOk(calculateBreaks(input))
    const r = rounded(input)
    expect(r.breaks).toEqual(plain.breaks)
    expect(r.serviceStart).toBe(plain.serviceStart)
    expect(r.startShift).toBe(0)
    expect(plain.rounded).toBe(false)
  })

  it('crosses midnight when the start rounds up to 00:00', () => {
    const r = rounded({ ...base, breaks: 2, start: minutes('23:58'), arrival: minutes('05:00') })
    expect(clockLabel(r.breaks[0].start)).toBe('00:00+1')
    expect(r.startShift).toBe(2)
  })

  it('gives no-time when a 5-minute break does not fit', () => {
    const result = calculateBreaks({
      ...base,
      start: minutes('10:01'),
      arrival: minutes('11:45'),
      round5: true,
    })
    expect(result).toEqual({ ok: false, error: 'no-time' })
  })
})

describe('calculateBreaks, with a mid-flight service', () => {
  it('puts the service after break 2 of 3, with a gap before it only', () => {
    const r = expectOk(
      calculateBreaks({
        breaks: 3,
        start: minutes('22:00'),
        gap: 5,
        arrival: minutes('07:00'),
        service: 80,
        mid: { after: 2, length: 45 },
      }),
    )
    // 9:00 − 1:20 follow-on − 0:45 mid − 3 × 5 = 6:40; ÷ 3 = 2:13, 1 min extra.
    expect(r.breakLength).toBe(133)
    expect(r.breaks.map((b) => [clockLabel(b.start), clockLabel(b.end)])).toEqual([
      ['22:00', '00:13+1'],
      ['00:18+1', '02:31+1'],
      ['03:21+1', '05:34+1'],
    ])
    expect(r.mid && [clockLabel(r.mid.start), clockLabel(r.mid.end)]).toEqual([
      '02:36+1',
      '03:21+1',
    ])
    expect(clockLabel(r.serviceStart)).toBe('05:39+1')
    expect(r.leftover).toBe(1)
  })

  it('puts the service after break 1 of 2', () => {
    const r = expectOk(
      calculateBreaks({
        breaks: 2,
        start: minutes('01:00'),
        gap: 5,
        arrival: minutes('09:00'),
        service: 80,
        mid: { after: 1, length: 45 },
      }),
    )
    // 8:00 − 1:20 − 0:45 − 2 × 5 = 5:45; ÷ 2 = 2:52, 1 min extra.
    expect(r.breaks.map((b) => [clockLabel(b.start), clockLabel(b.end)])).toEqual([
      ['01:00', '03:52'],
      ['04:42', '07:34'],
    ])
    expect(r.mid).toEqual({ after: 1, start: minutes('03:57'), end: minutes('04:42') })
    expect(clockLabel(r.serviceStart)).toBe('07:39')
  })

  it('keeps every time on 0 or 5 when rounded, with the service rounded up', () => {
    const r = expectOk(
      calculateBreaks({
        breaks: 3,
        start: minutes('22:00'),
        gap: 5,
        arrival: minutes('07:00'),
        service: 80,
        mid: { after: 2, length: 42 },
        round5: true,
      }),
    )
    expect(r.mid!.end - r.mid!.start).toBe(45)
    const all = [
      ...r.breaks.flatMap((b) => [b.start, b.end]),
      r.mid!.start,
      r.mid!.end,
      r.serviceStart,
    ]
    for (const t of all) expect(t % 5).toBe(0)
  })

  it('has no mid service when none is given, and rejects a bad position', () => {
    const input = { breaks: 3, start: 0, gap: 5, arrival: 600, service: 80 }
    expect(expectOk(calculateBreaks(input)).mid).toBeNull()
    for (const after of [0, 3, 1.5]) {
      expect(calculateBreaks({ ...input, mid: { after, length: 45 } })).toEqual({
        ok: false,
        error: 'bad-input',
      })
    }
  })

  it('gives no-time when the mid service leaves no room for the breaks', () => {
    expect(
      calculateBreaks({
        breaks: 2,
        start: minutes('10:00'),
        gap: 5,
        // 2:10 − 1:20 − 0:45 − 2 × 5 = −5: no time.
        arrival: minutes('12:10'),
        service: 80,
        mid: { after: 1, length: 45 },
      }),
    ).toEqual({ ok: false, error: 'no-time' })
  })
})
