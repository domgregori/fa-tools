/** How many equal crew breaks the flight is split into. */
export type BreakCount = 2 | 3 | 4

/** Everything the breaks calculation needs, in minutes from 00:00 in ARRIVAL time zone. */
export interface BreaksInput {
  /** Number of breaks: 2, 3 or 4. */
  breaks: number
  /** Clock minutes, start of the first break. */
  start: number
  /** Minutes between breaks and after the last break, before follow-on service. */
  gap: number
  /** Clock minutes, arrival time in the arrival time zone. */
  arrival: number
  /** Minutes, follow-on service after the last break. */
  service: number
  /**
   * Round to 5 minutes: the first break starts on the next 5-minute mark, the time between
   * breaks goes up and each break goes down to a multiple of 5. Then every break time and the
   * service start end in 0 or 5. The extra minutes go to follow-on service.
   */
  round5?: boolean
  /** A mid-flight service between two breaks; leave out when the flight has none. */
  mid?: MidServiceInput
}

/** A mid-flight service: it follows break `after` (after its gap); the next break starts at its end. */
export interface MidServiceInput {
  /** The break it follows, 1..breaks-1. */
  after: number
  /** Minutes. */
  length: number
}

/** The mid-flight service in a result, absolute minutes like the breaks. */
export interface MidServiceSlot {
  after: number
  start: number
  end: number
}

/** One break slot, absolute minutes from 00:00 of the start day (may be >= 1440). */
export interface BreakSlot {
  /** Break number, 1..N. */
  n: number
  start: number
  end: number
}

export type BreaksError = 'bad-breaks' | 'bad-input' | 'no-time'

export type BreaksResult =
  | {
      ok: true
      breakLength: number
      breaks: BreakSlot[]
      /** The mid-flight service, or null when there is none. */
      mid: MidServiceSlot | null
      gap: number
      serviceStart: number
      serviceLength: number
      /** Absolute arrival minute, after the +1440 if the flight crosses midnight. */
      arrival: number
      leftover: number
      available: number
      crossesMidnight: boolean
      /** True when the times were rounded to 5 minutes. */
      rounded: boolean
      /** Minutes the first break moved later to reach a 5-minute mark (0 when not rounded). */
      startShift: number
    }
  | { ok: false; error: BreaksError }

export const DEFAULT_GAP = 5
export const DEFAULT_SERVICE = 80
export const DEFAULT_MID_SERVICE = 45
export const BREAK_COUNTS: BreakCount[] = [2, 3, 4]

const MINUTES_PER_DAY = 1440

/** Split the crew rest time on a flight into equal breaks before follow-on service. */
export function calculateBreaks(input: BreaksInput): BreaksResult {
  if (!isBreakCount(input.breaks)) return { ok: false, error: 'bad-breaks' }
  if (!isValidInput(input)) return { ok: false, error: 'bad-input' }

  const n = input.breaks
  const round5 = input.round5 === true
  const crossesMidnight = input.arrival <= input.start
  const arrival = crossesMidnight ? input.arrival + MINUTES_PER_DAY : input.arrival
  // Rounded: the first break waits for the next 5-minute mark (it may pass midnight).
  const firstStart = round5 ? ceilTo(input.start, ROUND) : input.start
  const gap = round5 ? ceilTo(input.gap, ROUND) : input.gap
  const available = arrival - firstStart
  const midLength = input.mid ? (round5 ? ceilTo(input.mid.length, ROUND) : input.mid.length) : 0

  const rest = available - input.service - midLength - gap * n
  const breakLength = round5 ? floorTo(rest / n, ROUND) : Math.floor(rest / n)
  if (breakLength < 1) return { ok: false, error: 'no-time' }

  const leftover = rest - breakLength * n

  const breaks: BreakSlot[] = []
  let mid: MidServiceSlot | null = null
  let start = firstStart
  for (let k = 1; k <= n; k += 1) {
    const end = start + breakLength
    breaks.push({ n: k, start, end })
    start = end + gap
    // The mid-flight service takes the place after this break's gap; the next break waits for it.
    if (input.mid && k === input.mid.after) {
      mid = { after: k, start, end: start + midLength }
      start = mid.end
    }
  }

  const serviceStart = breaks[n - 1].end + gap
  const serviceLength = input.service + leftover

  return {
    ok: true,
    breakLength,
    breaks,
    mid,
    gap,
    serviceStart,
    serviceLength,
    arrival,
    leftover,
    available,
    crossesMidnight,
    rounded: round5,
    startShift: firstStart - input.start,
  }
}

const ROUND = 5

function ceilTo(minutes: number, step: number): number {
  return Math.ceil(minutes / step) * step
}

function floorTo(minutes: number, step: number): number {
  return Math.floor(minutes / step) * step
}

function isBreakCount(breaks: number): breaks is BreakCount {
  return BREAK_COUNTS.includes(breaks as BreakCount)
}

function isValidInput(input: BreaksInput): boolean {
  const mid = input.mid
  if (
    mid &&
    !(
      Number.isInteger(mid.after) &&
      mid.after >= 1 &&
      mid.after < input.breaks &&
      isWholeMinutes(mid.length)
    )
  ) {
    return false
  }
  return (
    isClock(input.start) &&
    isClock(input.arrival) &&
    isWholeMinutes(input.gap) &&
    isWholeMinutes(input.service)
  )
}

function isClock(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= 0 && minutes < MINUTES_PER_DAY
}

function isWholeMinutes(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= 0
}
