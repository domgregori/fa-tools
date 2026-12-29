/**
 * The graduation date in Settings, for Pay Rate. A small module apart from rates.ts, so Settings and
 * the settings link do not load the tool.
 */
import { readJSON, writeJSON } from '../../lib/storage'

export const GRADUATION_KEY = 'graduation-date'

/** "YYYY-MM-DD", a real date from 1960 on. */
export function isGraduationDate(v: unknown): v is string {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m || Number(m[1]) < 1960) return false
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3])
}

/** The saved graduation date, or '' when there is none. */
export function readGraduationDate(): string {
  const v = readJSON<unknown>(GRADUATION_KEY, '')
  return isGraduationDate(v) ? v : ''
}

export function writeGraduationDate(value: string): void {
  writeJSON(GRADUATION_KEY, isGraduationDate(value) ? value : '')
}

/**
 * Unpaid leave months: the months of unpaid leave that did not count for pay and vacation
 * (longevity, CBA 20.B.1 and the chart of CBA 25.O). Only the total is saved; the calculator in
 * Settings works it out from the leaves.
 */
export const LEAVE_KEY = 'unpaid-leave-months'
export const LEAVE_MAX = 240

export function isLeaveMonths(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= LEAVE_MAX
}

/** The saved unpaid leave months, or 0. */
export function readLeaveMonths(): number {
  const v = readJSON<unknown>(LEAVE_KEY, 0)
  return isLeaveMonths(v) ? v : 0
}

export function writeLeaveMonths(months: number): void {
  writeJSON(LEAVE_KEY, isLeaveMonths(months) ? months : 0)
}

/** The day longevity counts from: the graduation date, moved later by the leave months. */
export function longevityStart(graduated: Date, months: number): Date {
  const y = graduated.getFullYear()
  const m = graduated.getMonth() + months
  // The same day of the month, or the last day of a shorter month (Jan 31 + 1 month = Feb 28).
  const last = new Date(y, m + 1, 0).getDate()
  return new Date(y, m, Math.min(graduated.getDate(), last))
}

/** The saved graduation date with the leave months, for the tools; null when there is none. */
export function readLongevityStart(): Date | null {
  const v = readGraduationDate()
  if (!v) return null
  const [y, m, d] = v.split('-').map(Number)
  return longevityStart(new Date(y, m - 1, d), readLeaveMonths())
}

/** The two kinds of unpaid leave in the chart of CBA 25.O, for longevity. */
export type LeaveKind = 'thirty' | 'all'

/** One leave in the calculator: the first and the last day out. */
export interface Leave {
  kind: LeaveKind
  start: Date
  end: Date
}

const DAY = 24 * 60 * 60 * 1000
const MONTH_DAYS = 365.25 / 12

/** The days out, first and last day included. */
export function daysOut(l: Leave): number {
  const a = Date.UTC(l.start.getFullYear(), l.start.getMonth(), l.start.getDate())
  const b = Date.UTC(l.end.getFullYear(), l.end.getMonth(), l.end.getDate())
  return Math.max(0, Math.round((b - a) / DAY) + 1)
}

/** The days of a leave that do not count: all after the first 30, or none. */
export function daysNotCounted(l: Leave): number {
  return l.kind === 'thirty' ? Math.max(0, daysOut(l) - 30) : 0
}

/** The days that do not count, as whole months (to the nearest month). */
export function leaveMonths(leaves: Leave[]): number {
  const days = leaves.reduce((sum, l) => sum + daysNotCounted(l), 0)
  return Math.min(LEAVE_MAX, Math.round(days / MONTH_DAYS))
}

/**
 * The leaves in the calculator, as the FA entered them: kept on this phone so the calculator opens
 * with them, but not in the settings link (only the total moves).
 */
export const LEAVES_KEY = 'unpaid-leaves'

/** One saved leave: the name of its kind and the two days, as the date fields give them. */
export interface SavedLeave {
  type: string
  start: string
  end: string
}

const isDay = (v: unknown) => v === '' || isGraduationDate(v)

export function readLeaves(): SavedLeave[] {
  const v = readJSON<unknown>(LEAVES_KEY, [])
  if (!Array.isArray(v)) return []
  return v
    .filter(
      (l): l is SavedLeave =>
        typeof l === 'object' &&
        l !== null &&
        typeof l.type === 'string' &&
        l.type.length <= 60 &&
        isDay(l.start) &&
        isDay(l.end),
    )
    .slice(0, 50)
    .map((l) => ({ type: l.type, start: l.start, end: l.end }))
}

export function writeLeaves(leaves: SavedLeave[]): void {
  writeJSON(
    LEAVES_KEY,
    leaves.map((l) => ({ type: l.type, start: l.start, end: l.end })),
  )
}
