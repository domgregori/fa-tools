/**
 * The usual RAP times of each base (content/rap/rap-times.csv). Crew Scheduling publishes them
 * in the bid package each month (CBA 12.G.2), so they can change: the app also gets the file
 * from GitHub.
 *
 * Header: month,base,A,B,C,D. The month is JAN to DEC: the file can hold, for example, last month,
 * this month and next month. Each cell "HHMM-HHMM", or empty when the base has no such RAP.
 */

export const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const

export const RAP_LETTERS = ['A', 'B', 'C', 'D'] as const
export type RapLetter = (typeof RAP_LETTERS)[number]

/** Minutes after 00:00. An end at or before the start is the next day (+1440); "2400" is 1440. */
export interface RapTime {
  start: number
  end: number
}

export type RapTimes = Record<string, Partial<Record<RapLetter, RapTime>>>

function minutes(hhmm: string): number {
  const h = Number(hhmm.slice(0, 2))
  const m = Number(hhmm.slice(2))
  if (!/^\d{4}$/.test(hhmm) || m > 59 || h > 24 || (h === 24 && m > 0)) throw new Error(hhmm)
  return h * 60 + m
}

export function parseRapTime(cell: string): RapTime {
  const m = /^(\d{4})-(\d{4})$/.exec(cell.trim())
  if (!m) throw new Error(`Bad RAP time: ${cell}`)
  const start = minutes(m[1])
  let end = minutes(m[2])
  if (start >= 1440) throw new Error(`Bad RAP start: ${cell}`)
  if (end <= start) end += 1440
  return { start, end }
}

/** By month, in the order of the file. */
export type RapMonths = Record<string, RapTimes>

/** Throws when the file cannot be read: a bad file from GitHub is then not used. */
export function parseRapTimes(text: string): RapMonths {
  const lines = text.trim().split(/\r?\n/)
  if (lines[0].trim() !== 'month,base,A,B,C,D') throw new Error('Bad header')
  const out: RapMonths = {}
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue
    const [month, base, ...cells] = line.split(',').map((c) => c.trim())
    if (!(MONTHS as readonly string[]).includes(month)) throw new Error(`Bad month: ${line}`)
    if (!/^[A-Z]{3}$/.test(base) || cells.length !== 4) throw new Error(`Bad row: ${line}`)
    out[month] ??= {}
    if (out[month][base]) throw new Error(`Base two times in a month: ${line}`)
    out[month][base] = {}
    cells.forEach((cell, i) => {
      if (cell) out[month][base][RAP_LETTERS[i]] = parseRapTime(cell)
    })
  }
  if (Object.keys(out).length === 0) throw new Error('No months')
  return out
}

/** The month of a date ("DEC"), or the first month of the file when it does not have that month. */
export function monthFor(months: RapMonths, on: Date): string {
  const name = MONTHS[on.getMonth()]
  return name in months ? name : Object.keys(months)[0]
}

/** "0200–1400" for a button. */
export function rapLabel(t: RapTime): string {
  const f = (m: number) => {
    const v = m === 1440 ? 1440 : m % 1440
    return `${String(Math.floor(v / 60)).padStart(2, '0')}${String(v % 60).padStart(2, '0')}`
  }
  return `${f(t.start)}–${f(t.end)}`
}
