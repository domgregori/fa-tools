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

/** Minutes as hours and minutes with units: 80 → "1h 20m", 45 → "45m", 120 → "2h 00m". */
export function formatHM(minutes: number): string {
  const h = Math.floor(minutes / MINUTES_PER_HOUR)
  const m = minutes % MINUTES_PER_HOUR
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`
}

/** Digits as typed, shown with units: "120" → "1h 20m", "45" → "45m", "" → "". */
export function digitsToHM(digits: string): string {
  if (digits === '') return ''
  if (digits.length <= 2) return `${digits}m`
  return `${digits.slice(0, -2)}h ${digits.slice(-2)}m`
}

/**
 * A duration in "1h 20m", "1h", "45m", "1:20" or plain digits ("120" is 1:20, "45" is 0:45).
 * Minutes past the hour must be under 60; "80m" alone is 80 minutes.
 */
export function parseHM(text: string): number | null {
  const t = text.trim().toLowerCase()
  const hm = /^(?:(\d{1,2})h)?\s*(?:(\d{1,3})m)?$/.exec(t)
  if (hm && (hm[1] !== undefined || hm[2] !== undefined)) {
    const h = Number(hm[1] ?? 0)
    const m = Number(hm[2] ?? 0)
    if (hm[1] !== undefined && m >= MINUTES_PER_HOUR) return null
    return h * MINUTES_PER_HOUR + m
  }
  return parseDuration(t)
}

/**
 * When an answer was made, for a line under it: "today at 18:42", "yesterday at 07:15",
 * or "Fri, Dec 18 at 07:15". Local (phone) time, 24-hour.
 */
export function formatWhen(at: Date, now: Date, locale?: string): string {
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((day(now) - day(at)) / 86_400_000)
  if (days === 0) return `today at ${time}`
  if (days === 1) return `yesterday at ${time}`
  const date = at.toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(at.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  })
  return `${date} at ${time}`
}
