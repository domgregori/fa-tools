import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import text from '../../../tests/data/schedule-bymonth.json?raw'
import {
  forStorage,
  isSchedule,
  linkMonths,
  parseSchedule,
  portalUrl,
  ScheduleError,
} from './schedule'
import type { DutyPeriod, Flight, Sequence, ScheduleEvent } from './schedule'
import { readSchedule, SCHEDULE_KEY, writeSchedule } from './saved'

const schedule = parseSchedule(text)

/** The first sequence of the schedule with this code. */
function sequence(code: string): Sequence {
  const found = schedule.events.find((e): e is Sequence => e.kind === 'sequence' && e.code === code)
  if (!found) throw new Error(`no sequence ${code}`)
  return found
}

/** The flight with this number in a duty period. */
function flight(duty: DutyPeriod, number: string): Flight {
  const found = duty.flights.find((f) => f.number === number)
  if (!found) throw new Error(`no flight ${number}`)
  return found
}

/** The day of the calendar with this date. */
function day(date: string) {
  const found = schedule.weeks.flat().find((d) => d.date === date)
  if (!found) throw new Error(`no day ${date}`)
  return found
}

describe('parseSchedule: the month', () => {
  it('reads the contract month', () => {
    expect(schedule.month).toEqual({
      name: 'DEC2026',
      display: 'DECEMBER 2026',
      start: '2026-12-02',
      end: '2026-12-31',
    })
  })

  it('reads the pay, the base and the time of the data', () => {
    expect(schedule.projectedPay).toBe('36:40')
    expect(schedule.base).toBe('MIA')
    expect(schedule.asOf).toBe('2026-12-20T09:00')
  })

  it('keeps no employee id and no other extra field', () => {
    const json = JSON.stringify(schedule)
    expect(json).not.toContain('100000')
    expect(json).not.toContain('TradeBoard')
    expect(json).not.toContain('ScheduleChange')
    expect(json).not.toContain('divId')
  })
})

describe('parseSchedule: the events', () => {
  it('reads the four events in report order', () => {
    expect(schedule.events.map((e) => e.code)).toEqual(['4101', '4202', '4303', 'RQ'])
    // A training event as the portal writes it: no sequenceCode, "RQ - " and type "RQ".
    expect(schedule.events[3]).toEqual({
      kind: 'other',
      type: 'Training',
      code: 'RQ',
      title: 'RQ',
      credit: '00:00',
      start: '2026-12-22T08:00:00',
      end: '2026-12-23T16:00:00',
    })
  })

  it('reads sequence 4101 and its two duty periods', () => {
    const seq = sequence('4101')
    expect(seq).toMatchObject({
      kind: 'sequence',
      code: '4101',
      report: '2026-12-04T19:30:00',
      release: '2026-12-07T07:00:00',
      credit: '17:00',
      creditActual: '17:00',
      block: '17:00',
      blockActual: '16:20',
      tafb: '59:30',
      rigs: '00:00',
      position: '07',
      equipment: '777',
      ipd: true,
      international: true,
      calendarDays: 4,
    })
    expect(seq.duties).toHaveLength(2)
    expect(seq.duties[0]).toMatchObject({
      number: 1,
      begin: '2026-12-04T19:30:00',
      end: '2026-12-05T05:10:00',
      dutyTime: '10:10',
      pay: '08:30',
      block: '08:05',
      layover: '39:00',
      layoverCity: 'GRU',
    })
    expect(seq.duties[0].flights).toEqual([
      {
        number: '901',
        from: 'MIA',
        to: 'GRU',
        departs: '2026-12-04T20:45:00',
        arrives: '2026-12-05T05:15:00',
        departActual: '20:50',
        arriveActual: '04:55',
        block: '08:30',
        groundTime: '',
        deadhead: false,
        cancelled: false,
        removed: false,
        hotel: { name: 'Example Layover Hotel', phone: '+1 555 0100' },
        transportIn: { name: 'Example Shuttle', phone: '+1 555 0101' },
        transportOut: { name: 'Example Shuttle', phone: '+1 555 0101' },
      },
    ])
    expect(seq.duties[1]).toMatchObject({ number: 2, layover: '', layoverCity: '' })
    // The last flight has no accommodation: the fields are not there at all.
    expect(seq.duties[1].flights[0].hotel).toBeUndefined()
    expect(seq.duties[1].flights[0].transportIn).toBeUndefined()
    expect(seq.duties[1].flights[0].transportOut).toBeUndefined()
  })

  it('reads the deadheads, the cancelled flight and the ground times of 4303', () => {
    const seq = sequence('4303')
    const first = seq.duties[0]
    const second = seq.duties[1]
    expect(flight(first, '2201').groundTime).toBe('01:00')
    expect(flight(first, '2202').deadhead).toBe(true)
    expect(flight(first, '2202').groundTime).toBe('')
    expect(flight(first, '2201').deadhead).toBe(false)
    expect(flight(second, '2204').cancelled).toBe(true)
    expect(flight(second, '2204').groundTime).toBe('')
  })
})

describe('parseSchedule: the calendar', () => {
  it('reads five weeks of seven days, in order', () => {
    expect(schedule.weeks).toHaveLength(5)
    expect(schedule.weeks.map((w) => w.length)).toEqual([7, 7, 7, 7, 7])
  })

  it('reads the days of the month, with their events', () => {
    expect(day('2026-11-29')).toEqual({
      date: '2026-11-29',
      day: 29,
      inMonth: false,
      events: [],
    })
    expect(day('2026-12-04').events).toEqual(['4101'])
    expect(day('2026-12-04').inMonth).toBe(true)
    expect(day('2026-12-22').events).toEqual(['RQ'])
    // The other days of a trip name it only by UID in DayEventIdsCSV, as the portal writes it.
    expect(day('2026-12-05').events).toEqual(['4101'])
    expect(day('2026-12-07').events).toEqual(['4101'])
    expect(day('2026-12-23').events).toEqual(['RQ'])
    expect(day('2026-12-08').events).toEqual([])
    expect(day('2026-12-08').events).toEqual([])
  })
})

describe('forStorage', () => {
  it('takes every hotel and transport out, and leaves the input alone', () => {
    const before = JSON.stringify(schedule)
    const stored = forStorage(schedule)
    expect(JSON.stringify(schedule)).toBe(before)
    expect(JSON.stringify(stored)).not.toMatch(
      /Example Layover Hotel|Example Shuttle|hotel|transportIn/,
    )
    for (const e of stored.events) {
      if (e.kind !== 'sequence') continue
      for (const d of e.duties) {
        for (const f of d.flights) {
          expect('hotel' in f).toBe(false)
          expect('transportIn' in f).toBe(false)
          expect('transportOut' in f).toBe(false)
        }
      }
    }
    // Everything else stays the same.
    const withoutContacts = (s: typeof schedule) => ({
      ...s,
      events: s.events.map((e: ScheduleEvent) =>
        e.kind !== 'sequence'
          ? e
          : {
              ...e,
              duties: e.duties.map((d) => ({
                ...d,
                flights: d.flights.map((f) => {
                  const copy = { ...f }
                  delete copy.hotel
                  delete copy.transportIn
                  delete copy.transportOut
                  return copy
                }),
              })),
            },
      ),
    })
    expect(stored).toEqual(withoutContacts(schedule))
  })
})

describe('parseSchedule errors', () => {
  const problem = (input: string): string | null => {
    try {
      parseSchedule(input)
      return null
    } catch (e) {
      return e instanceof ScheduleError ? e.problem : 'other error'
    }
  }

  it('throws notJson for text that is not JSON, and for the sample cut in half', () => {
    expect(problem('hello')).toBe('notJson')
    expect(problem(text.slice(0, Math.floor(text.length / 2)))).toBe('notJson')
    expect(problem('')).toBe('notJson')
  })

  it('throws notSchedule for JSON that is not a schedule', () => {
    expect(problem('{}')).toBe('notSchedule')
    expect(problem('[1,2]')).toBe('notSchedule')
    expect(problem(JSON.stringify({ Calendar: { ContractMonth: { Name: 'DEC2026' } } }))).toBe(
      'notSchedule',
    )
    expect(
      problem(
        JSON.stringify({
          Calendar: { ContractMonth: { Name: 'DEC2026' }, Weeks: [] },
          EventListModel: {},
        }),
      ),
    ).toBe('notSchedule')
  })

  it('skips events that are not objects and takes empty lists for missing ones', () => {
    const s = parseSchedule(
      JSON.stringify({
        Calendar: {
          ContractMonth: { Name: 'JAN2027' },
          Weeks: [{ Days: [{ Date: '2027-01-01T00:00:00', DayInMonth: 1 }] }],
        },
        EventListModel: {
          events: [
            null,
            'text',
            7,
            { eventType: 'sequence', sequenceCode: '1001', report: '2027-01-02T06:00:00' },
            { eventType: 'Vacation', report: '2027-01-01T00:00:00' },
          ],
        },
      }),
    )
    expect(s.base).toBe('')
    expect(s.projectedPay).toBe('')
    expect(s.asOf).toBe('')
    expect(s.events.map((e) => e.kind)).toEqual(['other', 'sequence'])
    expect(s.events[0]).toEqual({
      kind: 'other',
      type: 'Vacation',
      code: 'Vacation',
      title: 'Vacation',
      credit: '',
      start: '2027-01-01T00:00:00',
      end: '',
    })
    expect(s.events[1]).toMatchObject({
      kind: 'sequence',
      code: '1001',
      credit: '',
      ipd: false,
      international: false,
      calendarDays: 0,
      duties: [],
    })
    expect(s.weeks).toEqual([[{ date: '2027-01-01', day: 1, inMonth: true, events: [] }]])
  })
})

describe('isSchedule', () => {
  it('accepts a parsed schedule, also after a trip through JSON', () => {
    expect(isSchedule(schedule)).toBe(true)
    expect(isSchedule(JSON.parse(JSON.stringify(schedule)))).toBe(true)
  })

  it('refuses other values', () => {
    expect(isSchedule(null)).toBe(false)
    expect(isSchedule('')).toBe(false)
    expect(isSchedule({})).toBe(false)
    expect(isSchedule({ month: 1 })).toBe(false)
  })
})

describe('portalUrl and linkMonths', () => {
  it('makes the link of a month', () => {
    expect(portalUrl(12, 2026)).toBe(
      'https://faportal.aa.com/schedule/bymonth?month=12&year=2026&loadMonthlyEvents=false',
    )
  })

  it('gives this month and the next, also in December', () => {
    expect(linkMonths(new Date(2026, 11, 29))).toEqual([
      { month: 12, year: 2026 },
      { month: 1, year: 2027 },
    ])
    expect(linkMonths(new Date(2026, 5, 15))).toEqual([
      { month: 6, year: 2026 },
      { month: 7, year: 2026 },
    ])
  })
})

describe('saved schedule', () => {
  beforeEach(() => {
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
      removeItem: (key: string) => void map.delete(key),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the schedule without the hotel and transport', () => {
    expect(readSchedule()).toBeNull()
    writeSchedule(schedule)
    const back = readSchedule()
    expect(back).toEqual(forStorage(schedule))
    expect(JSON.stringify(localStorage.getItem('fa-tools:' + SCHEDULE_KEY))).not.toContain('hotel')
    writeSchedule(null)
    expect(readSchedule()).toBeNull()
  })

  it('reads nothing from a value with a wrong shape', () => {
    localStorage.setItem('fa-tools:' + SCHEDULE_KEY, JSON.stringify({ month: 1 }))
    expect(readSchedule()).toBeNull()
  })
})
