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
