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
      gap: number
      serviceStart: number
      serviceLength: number
      /** Absolute arrival minute, after the +1440 if the flight crosses midnight. */
      arrival: number
      leftover: number
      available: number
      crossesMidnight: boolean
    }
  | { ok: false; error: BreaksError }

export const DEFAULT_GAP = 5
export const DEFAULT_SERVICE = 80
export const BREAK_COUNTS: BreakCount[] = [2, 3, 4]

const MINUTES_PER_DAY = 1440

/** Split the crew rest time on a flight into equal breaks before follow-on service. */
export function calculateBreaks(input: BreaksInput): BreaksResult {
  if (!isBreakCount(input.breaks)) return { ok: false, error: 'bad-breaks' }
  if (!isValidInput(input)) return { ok: false, error: 'bad-input' }

  const n = input.breaks
  const crossesMidnight = input.arrival <= input.start
  const arrival = crossesMidnight ? input.arrival + MINUTES_PER_DAY : input.arrival
  const available = arrival - input.start

  const rest = available - input.service - input.gap * n
  const breakLength = Math.floor(rest / n)
  if (breakLength < 1) return { ok: false, error: 'no-time' }

  const leftover = rest - breakLength * n

  const breaks: BreakSlot[] = []
  for (let k = 1; k <= n; k += 1) {
    const start = input.start + (k - 1) * (breakLength + input.gap)
    breaks.push({ n: k, start, end: start + breakLength })
  }

  const serviceStart = breaks[n - 1].end + input.gap
  const serviceLength = input.service + leftover

  return {
    ok: true,
    breakLength,
    breaks,
    gap: input.gap,
    serviceStart,
    serviceLength,
    arrival,
    leftover,
    available,
    crossesMidnight,
  }
}

function isBreakCount(breaks: number): breaks is BreakCount {
  return BREAK_COUNTS.includes(breaks as BreakCount)
}

function isValidInput(input: BreaksInput): boolean {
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
