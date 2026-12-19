const MINUTES_PER_DAY = 1440
const MINUTES_PER_HOUR = 60

/** Parse a clock time ('HH:MM', 'H:MM', 'HHMM', 'HMM', 'HH' or 'H') to minutes after 00:00, or null. */
export function parseClock(text: string): number | null {
  return parseClockLike(text)
}

/** Parse a duration ('HH:MM', 'H:MM', 'HHMM', 'HMM', 'HH' or 'H') to minutes, or null. */
export function parseDuration(text: string): number | null {
  return parseClockLike(text)
}

function parseClockLike(text: string): number | null {
  const trimmed = text.trim()
  const colon = /^(\d{1,2}):(\d{2})$/.exec(trimmed)
  if (colon) {
    const hours = Number(colon[1])
    const minutes = Number(colon[2])
    return isValid(hours, minutes) ? hours * MINUTES_PER_HOUR + minutes : null
  }
  const digits = /^\d{1,4}$/.exec(trimmed)
  if (!digits) return null
  const raw = digits[0]
  let hours: number
  let minutes: number
  if (raw.length <= 2) {
    hours = Number(raw)
    minutes = 0
  } else {
    hours = Number(raw.slice(0, raw.length - 2))
    minutes = Number(raw.slice(-2))
  }
  return isValid(hours, minutes) ? hours * MINUTES_PER_HOUR + minutes : null
}

function isValid(hours: number, minutes: number): boolean {
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59
}

/** Format an absolute minute count as 'HH:MM' of the time of day, wrapping any integer. */
export function formatClock(minutes: number): string {
  const ofDay = mod1440(minutes)
  const hours = Math.floor(ofDay / MINUTES_PER_HOUR)
  const mins = ofDay % MINUTES_PER_HOUR
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

/** Format a duration in minutes as 'H:MM' with no leading zero on hours. */
export function formatDuration(minutes: number): string {
  const sign = minutes < 0 ? '-' : ''
  const total = Math.abs(minutes)
  const hours = Math.floor(total / MINUTES_PER_HOUR)
  const mins = total % MINUTES_PER_HOUR
  return `${sign}${hours}:${String(mins).padStart(2, '0')}`
}

/** Whole days an absolute minute count lies past 00:00 of the sign-in day. */
export function dayOffset(minutes: number): number {
  return Math.floor(minutes / MINUTES_PER_DAY)
}

function mod1440(minutes: number): number {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
}
