/**
 * The Crew Portal page "schedule/bymonth", as JSON, read into a small schedule.
 *
 * This file has no imports and no DOM: parseSchedule reads the pasted JSON text and keeps only
 * the fields the app shows, forStorage takes the hotel and transport out of a schedule before it
 * is kept on the phone, and portalUrl and linkMonths make the link the page was copied from.
 * The screen itself, the registry and the routing are elsewhere.
 */

/** A place with a name and a phone number: a hotel or the transport to it. */
export interface Contact {
  name: string
  phone: string
}

/** One flight of a duty period. */
export interface Flight {
  /** flightNumber. */
  number: string
  /** departStation. */
  from: string
  /** arrivalStation. */
  to: string
  /** departureDateTime, the ISO text as it is ("2026-12-04T20:45:00"). */
  departs: string
  /** arrivalDateTime. */
  arrives: string
  /** departTime ("20:50"), '' when empty. */
  departActual: string
  /** arriveTime, '' when empty. */
  arriveActual: string
  /** block ("08:30"). */
  block: string
  /** groundTime; '' when it is "00:00". */
  groundTime: string
  /** deadHeadType is not blank. */
  deadhead: boolean
  /** isCancelled. */
  cancelled: boolean
  /** isRemoved. */
  removed: boolean
  /** accommodation.hotel, only when the name is not blank. */
  hotel?: Contact
  /** accommodation.inBoundTransportation. */
  transportIn?: Contact
  /** accommodation.outBoundTransportation. */
  transportOut?: Contact
}

/** One duty period of a sequence. */
export interface DutyPeriod {
  /** dutyNumber. */
  number: number
  /** beginDate (ISO text). */
  begin: string
  /** endDate. */
  end: string
  /** dutyDayTime. */
  dutyTime: string
  /** pay. */
  pay: string
  /** block. */
  block: string
  /** layoverBreakTime, '' when blank. */
  layover: string
  /** The arrival station of the last flight when layover is not '', else ''. */
  layoverCity: string
  flights: Flight[]
}

/** A sequence: a trip with its report and release times. */
export interface Sequence {
  kind: 'sequence'
  /** sequenceCode. */
  code: string
  /** report (ISO text). */
  report: string
  /** release. */
  release: string
  /** credit.scheduled. */
  credit: string
  /** credit.actual. */
  creditActual: string
  /** block.scheduled. */
  block: string
  /** block.actual. */
  blockActual: string
  /** tafb.scheduled. */
  tafb: string
  /** rigs.scheduled. */
  rigs: string
  /** position. */
  position: string
  /** equipment. */
  equipment: string
  /** isIPD. */
  ipd: boolean
  /** isInternational. */
  international: boolean
  /** calendarDays. */
  calendarDays: number
  duties: DutyPeriod[]
}

/** An event that is not a sequence (training, vacation, reserve ...): only what all events have. */
export interface OtherEvent {
  kind: 'other'
  /** eventType ("Training"). */
  type: string
  /** The Id of the event in the calendar: sequenceCode, else type ("TI"), else eventType. */
  code: string
  /** eventDescription without a "-" at the end, else code, else eventType. */
  title: string
  /** credit.scheduled, '' when missing. */
  credit: string
  /** report, '' when missing. */
  start: string
  /** release, '' when missing. */
  end: string
}

/** A sequence or any other event of the month. */
export type ScheduleEvent = Sequence | OtherEvent

/** One day of the month calendar. */
export interface CalendarDay {
  /** "YYYY-MM-DD" from Date. */
  date: string
  /** DayInMonth. */
  day: number
  /** Not IsOutsideContractMonth. */
  inMonth: boolean
  /** The Id of each event on this day (the sequence codes), [] when none. */
  events: string[]
}

/** The parsed schedule of one month. */
export interface Schedule {
  /** ContractMonth: Name, DisplayMonth, StartDate and EndDate as "YYYY-MM-DD". */
  month: { name: string; display: string; start: string; end: string }
  /** Calendar.ProjectedPay, '' when missing. */
  projectedPay: string
  /** The base of the first sequence, '' when none. */
  base: string
  /** Calendar.StatusDate cut to "YYYY-MM-DDTHH:MM", '' when missing. */
  asOf: string
  /** Calendar.Weeks[].Days, in order. */
  weeks: CalendarDay[][]
  /** EventListModel.events, sorted by start time (report). */
  events: ScheduleEvent[]
}

export type ScheduleProblem = 'notJson' | 'notSchedule'

/** The pasted text is not JSON, or not the schedule of a month. */
export class ScheduleError extends Error {
  constructor(readonly problem: ScheduleProblem) {
    super(problem === 'notJson' ? 'The text is not JSON' : 'The text is not a schedule')
    this.name = 'ScheduleError'
  }
}

/** The portal page with the JSON of a month (month 1-12). */
export function portalUrl(month: number, year: number): string {
  return `https://faportal.aa.com/schedule/bymonth?month=${month}&year=${year}&loadMonthlyEvents=false`
}

/** This month and the next as { month, year }, from a day (December gives January of next year). */
export function linkMonths(today: Date): { month: number; year: number }[] {
  const month = today.getMonth() + 1
  const year = today.getFullYear()
  if (month === 12)
    return [
      { month: 12, year },
      { month: 1, year: year + 1 },
    ]
  return [
    { month, year },
    { month: month + 1, year },
  ]
}

type Json = Record<string, unknown>

function isRecord(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** The value as text: null and missing give ''. */
function asText(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

/** The value as a number: missing or not a number gives 0. */
function asNumber(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

/** True only for true. */
function asBool(v: unknown): boolean {
  return v === true
}

/** The value as a list: anything else is an empty list. */
function asList(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

/** The value as an object: anything else is {}. */
function asObject(v: unknown): Json {
  return isRecord(v) ? v : {}
}

/** "2026-12-02T00:00:00" → "2026-12-02"; '' stays ''. */
function dateOnly(value: string): string {
  return value.slice(0, 10)
}

/** "2026-12-20T09:00:00.0000000" → "2026-12-20T09:00"; '' stays ''. */
function minuteOf(value: string): string {
  return value.slice(0, 16)
}

/** A hotel or a transport, when it has a name. */
function parseContact(v: unknown): Contact | undefined {
  const o = asObject(v)
  const name = asText(o.name)
  if (name.trim() === '') return undefined
  return { name, phone: asText(o.phone) }
}

/** A transport, when the stay has an object for it (the name may be blank). */
function parseTransport(v: unknown): Contact | undefined {
  if (!isRecord(v)) return undefined
  return { name: asText(v.name), phone: asText(v.phone) }
}

/** One flight, with its hotel and transports when it has them. */
function parseFlight(v: unknown): Flight {
  const o = asObject(v)
  const groundTime = asText(o.groundTime)
  const flight: Flight = {
    number: asText(o.flightNumber),
    from: asText(o.departStation),
    to: asText(o.arrivalStation),
    departs: asText(o.departureDateTime),
    arrives: asText(o.arrivalDateTime),
    departActual: asText(o.departTime),
    arriveActual: asText(o.arriveTime),
    block: asText(o.block),
    groundTime: groundTime === '00:00' ? '' : groundTime,
    deadhead: asText(o.deadHeadType).trim() !== '',
    cancelled: asBool(o.isCancelled),
    removed: asBool(o.isRemoved),
  }
  const stay = asObject(o.accommodation)
  const hotel = parseContact(stay.hotel)
  if (hotel) flight.hotel = hotel
  const transportIn = parseTransport(stay.inBoundTransportation)
  if (transportIn) flight.transportIn = transportIn
  const transportOut = parseTransport(stay.outBoundTransportation)
  if (transportOut) flight.transportOut = transportOut
  return flight
}

/** One duty period, with the city of its layover when it has one. */
function parseDuty(v: unknown): DutyPeriod {
  const o = asObject(v)
  const flights = asList(o.flights).map(parseFlight)
  const layover = asText(o.layoverBreakTime)
  const last = flights[flights.length - 1]
  return {
    number: asNumber(o.dutyNumber),
    begin: asText(o.beginDate),
    end: asText(o.endDate),
    dutyTime: asText(o.dutyDayTime),
    pay: asText(o.pay),
    block: asText(o.block),
    layover,
    layoverCity: layover !== '' && last ? last.to : '',
    flights,
  }
}

/** A sequence event. */
function parseSequence(o: Json): Sequence {
  const credit = asObject(o.credit)
  const block = asObject(o.block)
  const tafb = asObject(o.tafb)
  const rigs = asObject(o.rigs)
  return {
    kind: 'sequence',
    code: asText(o.sequenceCode),
    report: asText(o.report),
    release: asText(o.release),
    credit: asText(credit.scheduled),
    creditActual: asText(credit.actual),
    block: asText(block.scheduled),
    blockActual: asText(block.actual),
    tafb: asText(tafb.scheduled),
    rigs: asText(rigs.scheduled),
    position: asText(o.position),
    equipment: asText(o.equipment),
    ipd: asBool(o.isIPD),
    international: asBool(o.isInternational),
    calendarDays: asNumber(o.calendarDays),
    duties: asList(o.dutyPeriods).map(parseDuty),
  }
}

/** A sequence is an event with eventType "Sequence" (any case). */
function isSequenceType(v: unknown): boolean {
  return asText(v).trim().toLowerCase() === 'sequence'
}

/** An event of the list: a sequence or any other event. */
function parseEvent(o: Json): ScheduleEvent {
  if (isSequenceType(o.eventType)) return parseSequence(o)
  // A training event: eventDescription "TI - ", type "TI" (the Id in the calendar), no sequenceCode.
  const description = asText(o.eventDescription)
    .replace(/[\s-]+$/, '')
    .trim()
  const type = asText(o.eventType)
  const code = asText(o.sequenceCode).trim() || asText(o.type).trim() || type
  return {
    kind: 'other',
    type,
    code,
    title: description || code,
    credit: asText(asObject(o.credit).scheduled),
    start: asText(o.report),
    end: asText(o.release),
  }
}

/**
 * The Id of each event by its UID. The portal puts an event in Events only on its first day in
 * each week; the other days of a trip name it only by UID, in DayEventIdsCSV ("1" or "1,2").
 */
function eventIds(weeks: unknown[]): Map<string, string> {
  const ids = new Map<string, string>()
  for (const week of weeks)
    for (const day of asList(asObject(week).Days))
      for (const item of asList(asObject(day).Events)) {
        const e = asObject(item)
        const id = asText(e.Id).trim()
        if (id !== '' && (typeof e.UID === 'number' || typeof e.UID === 'string'))
          ids.set(String(e.UID), id)
      }
  return ids
}

/** One day of a calendar week. */
function parseDay(v: unknown, ids: Map<string, string>): CalendarDay {
  const o = asObject(v)
  const own = asList(o.Events)
    .map((item) => asText(asObject(item).Id).trim())
    .filter((id) => id !== '')
  const listed = asText(o.DayEventIdsCSV)
    .split(',')
    .map((uid) => ids.get(uid.trim()) ?? '')
    .filter((id) => id !== '')
  return {
    date: dateOnly(asText(o.Date)),
    day: asNumber(o.DayInMonth),
    inMonth: !asBool(o.IsOutsideContractMonth),
    events: [...new Set([...listed, ...own])],
  }
}

/**
 * Reads the pasted text. Throws ScheduleError('notJson') when the text is not JSON (also when
 * it is cut off), and ScheduleError('notSchedule') when it is JSON but has no
 * Calendar.ContractMonth.Name or no Calendar.Weeks array or no EventListModel.events array.
 */
export function parseSchedule(text: string): Schedule {
  let data: unknown
  try {
    data = JSON.parse(text.trim())
  } catch {
    throw new ScheduleError('notJson')
  }
  const root = asObject(data)
  const calendar = asObject(root.Calendar)
  const contractMonth = asObject(calendar.ContractMonth)
  const eventList = asObject(root.EventListModel)
  const name = asText(contractMonth.Name)
  if (name.trim() === '' || !Array.isArray(calendar.Weeks) || !Array.isArray(eventList.events)) {
    throw new ScheduleError('notSchedule')
  }

  const rawEvents = asList(eventList.events).filter(isRecord)
  let base = ''
  for (const e of rawEvents) {
    if (isSequenceType(e.eventType)) {
      base = asText(e.base)
      break
    }
  }

  const events = rawEvents
    .map((e) => ({ start: asText(e.report), event: parseEvent(e) }))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
    .map((e) => e.event)

  const ids = eventIds(asList(calendar.Weeks))
  const weeks = asList(calendar.Weeks).map((week) =>
    asList(asObject(week).Days).map((day) => parseDay(day, ids)),
  )

  return {
    month: {
      name,
      display: asText(contractMonth.DisplayMonth),
      start: dateOnly(asText(contractMonth.StartDate)),
      end: dateOnly(asText(contractMonth.EndDate)),
    },
    projectedPay: asText(calendar.ProjectedPay),
    base,
    asOf: minuteOf(asText(calendar.StatusDate)),
    weeks,
    events,
  }
}

/** A copy without the hotel and transport of each flight, to keep on the phone. */
export function forStorage(s: Schedule): Schedule {
  return {
    ...s,
    month: { ...s.month },
    weeks: s.weeks.map((week) => week.map((d) => ({ ...d, events: [...d.events] }))),
    events: s.events.map((e) => {
      if (e.kind === 'other') return { ...e }
      return {
        ...e,
        duties: e.duties.map((d) => ({
          ...d,
          flights: d.flights.map((f) => {
            const copy: Flight = { ...f }
            delete copy.hotel
            delete copy.transportIn
            delete copy.transportOut
            return copy
          }),
        })),
      }
    }),
  }
}

const isText = (v: unknown): v is string => typeof v === 'string'
const isBool = (v: unknown): v is boolean => typeof v === 'boolean'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function isContact(v: unknown): v is Contact {
  return isRecord(v) && isText(v.name) && isText(v.phone)
}

function isFlight(v: unknown): v is Flight {
  if (!isRecord(v)) return false
  return (
    isText(v.number) &&
    isText(v.from) &&
    isText(v.to) &&
    isText(v.departs) &&
    isText(v.arrives) &&
    isText(v.departActual) &&
    isText(v.arriveActual) &&
    isText(v.block) &&
    isText(v.groundTime) &&
    isBool(v.deadhead) &&
    isBool(v.cancelled) &&
    isBool(v.removed) &&
    (v.hotel === undefined || isContact(v.hotel)) &&
    (v.transportIn === undefined || isContact(v.transportIn)) &&
    (v.transportOut === undefined || isContact(v.transportOut))
  )
}

function isDuty(v: unknown): v is DutyPeriod {
  if (!isRecord(v)) return false
  return (
    isNum(v.number) &&
    isText(v.begin) &&
    isText(v.end) &&
    isText(v.dutyTime) &&
    isText(v.pay) &&
    isText(v.block) &&
    isText(v.layover) &&
    isText(v.layoverCity) &&
    Array.isArray(v.flights) &&
    v.flights.every(isFlight)
  )
}

function isSequence(v: unknown): v is Sequence {
  if (!isRecord(v) || v.kind !== 'sequence') return false
  return (
    isText(v.code) &&
    isText(v.report) &&
    isText(v.release) &&
    isText(v.credit) &&
    isText(v.creditActual) &&
    isText(v.block) &&
    isText(v.blockActual) &&
    isText(v.tafb) &&
    isText(v.rigs) &&
    isText(v.position) &&
    isText(v.equipment) &&
    isBool(v.ipd) &&
    isBool(v.international) &&
    isNum(v.calendarDays) &&
    Array.isArray(v.duties) &&
    v.duties.every(isDuty)
  )
}

function isOtherEvent(v: unknown): v is OtherEvent {
  if (!isRecord(v) || v.kind !== 'other') return false
  return (
    isText(v.type) &&
    isText(v.code) &&
    isText(v.title) &&
    isText(v.credit) &&
    isText(v.start) &&
    isText(v.end)
  )
}

function isCalendarDay(v: unknown): v is CalendarDay {
  if (!isRecord(v)) return false
  return (
    isText(v.date) &&
    isNum(v.day) &&
    isBool(v.inMonth) &&
    Array.isArray(v.events) &&
    v.events.every(isText)
  )
}

/** True when the value has the shape of a Schedule (for data read back from storage). */
export function isSchedule(v: unknown): v is Schedule {
  if (!isRecord(v)) return false
  const month = v.month
  if (
    !isRecord(month) ||
    !isText(month.name) ||
    !isText(month.display) ||
    !isText(month.start) ||
    !isText(month.end)
  ) {
    return false
  }
  return (
    isText(v.projectedPay) &&
    isText(v.base) &&
    isText(v.asOf) &&
    Array.isArray(v.weeks) &&
    v.weeks.every((week) => Array.isArray(week) && week.every(isCalendarDay)) &&
    Array.isArray(v.events) &&
    v.events.every((e) => isSequence(e) || isOtherEvent(e))
  )
}
