/**
 * Boarding Calc: when you must be on board, your report time, and boarding pay.
 * The boarding times are the times in force, from the APFA Boarding Times page. The contract
 * sets a start time and lets the company move it, with 60 days' notice, up to a limit
 * (CBA 11.M for domestic, CBA 14.F for international). Boarding pay: CBA 3.D.
 */

export type FlightType = 'domestic' | 'nipd' | 'ipd'
/** Domestic only: the passenger seats on the aircraft. */
export type Aircraft = 'under161' | 'seats161'

export interface BoardingRule {
  /** Minutes on board before the scheduled departure, as now in force. */
  minutes: number
  /** The time the contract starts from, and the other limit the company can move it to. */
  contract: number
  limit: number
  ref: string
}

export function boardingRule(type: FlightType, aircraft: Aircraft): BoardingRule {
  if (type === 'ipd') return { minutes: 50, contract: 50, limit: 45, ref: 'CBA 14.F.1' }
  if (type === 'nipd') return { minutes: 45, contract: 45, limit: 40, ref: 'CBA 14.F.2' }
  if (aircraft === 'under161') return { minutes: 35, contract: 30, limit: 35, ref: 'CBA 11.M.1' }
  // A321, 737 (CBA 11.M.2: up to 40) and the 777 and 787 widebodies (CBA 11.M.3: up to 45).
  return { minutes: 40, contract: 35, limit: 40, ref: 'CBA 11.M.2' }
}

/**
 * Report time, before the scheduled departure, when this is the first flight of the duty
 * period: 1:15 for IPD, 1:00 for NIPD and domestic (CBA 11.N.2 and 14.E).
 */
export function reportMinutes(type: FlightType): number {
  return type === 'ipd' ? 75 : 60
}

/** Boarding pay in cents: half the hourly rate for each boarding minute (CBA 3.D.2 and 3.D.3). */
export function boardingPayCents(rateCents: number, minutes: number): number {
  return Math.round((rateCents / 2) * (minutes / 60))
}
