/** The countdown line of an answer card, for example "Boarding in 1h 05m". */

/** Whole minutes as "1h 05m", or "45m" under an hour. */
function span(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`
}

export interface Countdown {
  /** "Boarding in", or "Departs in" once boarding has started. */
  label: string
  /** "1h 05m", rounded up so it never shows 0m too early. */
  value: string
  /** Boarding has started. */
  now: boolean
}

/**
 * Before `to`: "Boarding in 1h 05m". From `to` to `end`: "Departs in 12m", with `now` set.
 * After `end`, or with bad times: null (no countdown).
 */
export function countdown(
  now: Date,
  to: string,
  end: string,
  labels: [string, string] = ['Boarding in', 'Departs in'],
): Countdown | null {
  const t = Date.parse(to)
  const e = Date.parse(end)
  if (Number.isNaN(t) || Number.isNaN(e)) return null
  const n = now.getTime()
  if (n < t) return { label: labels[0], value: span(Math.ceil((t - n) / 60000)), now: false }
  if (n < e) return { label: labels[1], value: span(Math.ceil((e - n) / 60000)), now: true }
  return null
}

/**
 * The next time of day `minutes` (after 00:00; it can be below 0 or past 24:00) that is after
 * `now`, as a Date. A departure time with no date is taken as the next one.
 */
export function nextTimeOfDay(now: Date, minutes: number): Date {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setMinutes(minutes)
  while (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1)
  return d
}
