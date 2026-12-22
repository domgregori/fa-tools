/**
 * Reads the RAP table and the month from the text of a PBS cover sheet (pdftotext -layout), and
 * puts it in content/rap/rap-times.csv. Used by scripts/rap/import.ts. No imports, so Node can
 * run it from the script.
 */

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export interface RapTable {
  /** JAN to DEC. */
  month: string
  /** "DFW" → the four cells "0200-1400", in the order RAP A, B, C, D. */
  rows: Array<{ base: string; cells: string[] }>
}

/**
 * The bid month from the first page of the cover sheet: the line "December 2026 (02Dec26-31Dec26)",
 * a month and year, then the bid period. Returns the month as "DEC" and the line, or null.
 */
export function findMonth(firstPage: string): { month: string; line: string } | null {
  const m = new RegExp(
    `\\b(${MONTH_NAMES.join('|')})\\s+20\\d\\d\\s*\\(\\d{2}[A-Za-z]{3}\\d{2}\\s*-\\s*\\d{2}[A-Za-z]{3}\\d{2}\\)`,
  ).exec(firstPage)
  return m ? { month: m[1].slice(0, 3).toUpperCase(), line: m[0].replace(/\s+/g, ' ') } : null
}

/** The rows under "RAP Start and End Times": a base, then four times. */
export function findRapRows(text: string): RapTable['rows'] {
  const lines = text.split(/\r?\n/)
  const at = lines.findIndex((l) => /RAP Start and End Times/i.test(l))
  if (at < 0) throw new Error('No "RAP Start and End Times" table in the PDF.')
  const header = lines.slice(at + 1).find((l) => l.trim())
  if (!header || !/BASE\s+RAP A\s+RAP B\s+RAP C\s+RAP D/.test(header))
    throw new Error(`The RAP table header is not "BASE RAP A RAP B RAP C RAP D": ${header}`)
  const rows: RapTable['rows'] = []
  for (const line of lines.slice(lines.indexOf(header) + 1)) {
    if (!line.trim()) continue
    const m = /^\s*([A-Z]{3})((?:\s+\d{4}-\d{4}){4})\s*$/.exec(line)
    if (!m) break
    rows.push({ base: m[1], cells: m[2].trim().split(/\s+/) })
  }
  if (rows.length === 0) throw new Error('The RAP table has no rows.')
  return rows
}

/**
 * The CSV with the month's rows put in: in place of that month's rows when the month is there,
 * else at the end. Then only the last `keep` months stay.
 */
export function mergeMonth(csv: string, table: RapTable, keep = 3): string {
  const lines = csv.trim().split(/\r?\n/)
  const header = lines[0]
  const byMonth = new Map<string, string[]>()
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue
    const month = line.split(',')[0]
    byMonth.set(month, [...(byMonth.get(month) ?? []), line])
  }
  byMonth.set(
    table.month,
    table.rows.map((r) => [table.month, r.base, ...r.cells].join(',')),
  )
  const months = [...byMonth.keys()].slice(-keep)
  return [header, ...months.flatMap((m) => byMonth.get(m)!)].join('\n') + '\n'
}
