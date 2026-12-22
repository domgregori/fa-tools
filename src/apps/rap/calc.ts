/**
 * RAP Calc: a Reserve's RAP window, the rest before it, and if a trip can be assigned.
 * All times are minutes from 00:00 of the day the RAP starts (HBT). Below 0 is the day before,
 * 1440 and more the day after.
 *
 * - CBA 12.G.2: a RAP is 12 hours. A sequence may report no later than 2 hours after the RAP
 *   ends. On the last day of Reserve the RAP ends by 23:59. With a Flex Day after the RAP, the
 *   sign-in must be on or before 23:59.
 * - CBA 12.G.2: a Reserve joining a sequence in progress reports at the known departure minus
 *   1:00 (Domestic or NIPD) or 1:15 (IPD).
 * - CBA 12.E.1: 12 hours home base rest after a sequence. 12.E.4: no calls for the first 8:30.
 * - CBA 12.E.5: when the rest ends after the RAP start, the RAP starts 1 minute after the rest
 *   and ends at the published time.
 */

export const RAP_HOURS = 12 * 60
export const LATE_REPORT = 2 * 60
export const REST = 12 * 60
export const NO_CALLS = 8 * 60 + 30
export const LAST_MINUTE = 23 * 60 + 59

export interface RapInput {
  /** RAP start, minutes after 00:00. */
  start: number
  /** The published end (from the RAP times), when it is not 12 hours after the start. */
  end?: number
  /** Release from the last sequence (time of day), or null when there is no rest before. */
  release: number | null
  /** The last day of Reserve: the RAP ends by 23:59. */
  lastDay: boolean
  /** A Flex Day after this RAP: a sign-in by 23:59. */
  flexAfter: boolean
}

export interface Rap {
  /** The published window. */
  start: number
  end: number
  /** When you can be given work: the start, or 1 minute after your rest (12.E.5). */
  available: number
  /** The rest, when there was a release. */
  rest: { release: number; end: number; noCallsUntil: number } | null
  /** The rest ends at or after the RAP end: you go on the next full RAP. */
  nextRap: boolean
  /** The latest sequence report (sign-in). */
  latestReport: number
}

/** The release in the 24 hours up to the RAP start (a later time of day was the day before). */
export function releaseBefore(start: number, release: number): number {
  return release > start ? release - 1440 : release
}

export function rapWindow(input: RapInput): Rap {
  const { start, lastDay, flexAfter } = input
  const published = input.end ?? start + RAP_HOURS
  const end = lastDay || flexAfter ? Math.min(published, LAST_MINUTE) : published
  let rest: Rap['rest'] = null
  let available = start
  if (input.release !== null) {
    const release = releaseBefore(start, input.release)
    const restEnd = release + REST
    rest = { release, end: restEnd, noCallsUntil: release + NO_CALLS }
    if (restEnd >= start) available = restEnd + 1
  }
  const latest = flexAfter ? Math.min(end + LATE_REPORT, LAST_MINUTE) : end + LATE_REPORT
  return { start, end, available, rest, nextRap: available >= end, latestReport: latest }
}

/** Check-in before the departure when joining a sequence in progress. */
export function checkIn(ipd: boolean): number {
  return ipd ? 75 : 60
}

export type TripCheck =
  | { ok: true; report: number }
  | { ok: false; report: number; why: 'rest' | 'early' | 'late' | 'flex' }

/**
 * Can a sequence that reports at `reportClock` (time of day) be given for this RAP? The report
 * is taken in the 24 hours from 6 hours before you are available.
 */
export function checkTrip(rap: Rap, reportClock: number, flexAfter: boolean): TripCheck {
  let report = reportClock
  while (report < rap.available - 360) report += 1440
  while (report >= rap.available - 360 + 1440) report -= 1440
  if (rap.rest && report <= rap.rest.end) return { ok: false, report, why: 'rest' }
  if (report < rap.available) return { ok: false, report, why: 'early' }
  if (report > rap.latestReport)
    return {
      ok: false,
      report,
      why: flexAfter && report <= rap.end + LATE_REPORT ? 'flex' : 'late',
    }
  return { ok: true, report }
}

/** The crew bases at co-terminals: a Reserve there gets 3 hours call out (CBA 12.H.1, 17.A). */
export const CO_TERMINAL_BASES: readonly string[] = ['DCA', 'LAX', 'LGA', 'MIA']

/** Minutes from the call to the report: 2 hours, or 3 hours at a co-terminal (CBA 12.H.1). */
export function callOut(coTerminal: boolean): number {
  return coTerminal ? 3 * 60 : 2 * 60
}
