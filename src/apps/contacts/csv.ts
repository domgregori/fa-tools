/**
 * Contacts CSV: a small RFC 4180 reader and writer, and the column list.
 *
 * This file has no imports, so the Node script in scripts/contacts can use it too.
 */

export const COLUMNS = ['name', 'group', 'base', 'phone', 'email', 'website', 'notes'] as const
export type Column = (typeof COLUMNS)[number]

/** These columns are encoded in the committed file (see src/lib/cipher.ts). */
export const SECRET_COLUMNS = ['phone', 'email', 'website'] as const satisfies readonly Column[]

export type Contact = Record<Column, string>

/** Reads CSV text into rows of cells. Handles quotes, commas and line breaks in quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const src = text.replace(/^\uFEFF/, '')

  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  // Blank lines are not rows.
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

function quote(cell: string): string {
  return /[",\r\n]/.test(cell) || cell !== cell.trim() ? `"${cell.replace(/"/g, '""')}"` : cell
}

/** Writes rows as CSV text, with "\n" line ends and a final line break. */
export function writeCsv(rows: string[][]): string {
  return rows.map((r) => r.map(quote).join(',')).join('\n') + '\n'
}

/** Reads the contacts CSV. The header must name the columns in COLUMNS (any order). */
export function readContacts(text: string): Contact[] {
  const [header, ...rows] = parseCsv(text)
  if (!header) return []
  const names = header.map((h) => h.trim().toLowerCase())
  const missing = COLUMNS.filter((c) => !names.includes(c))
  if (missing.length > 0) throw new Error(`Contacts CSV: missing columns: ${missing.join(', ')}`)
  return rows.map((r) => {
    const contact = {} as Contact
    for (const col of COLUMNS) contact[col] = (r[names.indexOf(col)] ?? '').trim()
    return contact
  })
}

/** Writes contacts as CSV, sorted by group and then name. */
export function writeContacts(contacts: Contact[]): string {
  const sorted = [...contacts].sort(
    (a, b) =>
      a.group.localeCompare(b.group, 'en', { sensitivity: 'base' }) ||
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )
  return writeCsv([[...COLUMNS], ...sorted.map((c) => COLUMNS.map((col) => c[col]))])
}

/** Applies fn to each secret cell. The salt is the contact name. */
export function mapSecrets(
  contacts: Contact[],
  fn: (cell: string, salt: string) => string,
): Contact[] {
  return contacts.map((c) => {
    const out = { ...c }
    for (const col of SECRET_COLUMNS) out[col] = fn(c[col], c.name)
    return out
  })
}

/**
 * The phone cell: one or more numbers, separated by "|". Each number is "+", the country code
 * and the number, digits only (E.164), for example +18175400108. After the number, ",digits"
 * (pause, then dial) or ";digits" (wait, then dial) gives a menu choice, for example
 * +17865912900;1.
 */
export const PHONE_SEPARATOR = '|'
// +1 (US, Canada, Caribbean) has exactly 10 digits after the 1.
const PHONE_FORMAT = /^\+(?:1\d{10}|[2-9]\d{6,14})(?:[,;]\d+)?$/

/** Splits a phone cell into its numbers. */
export function splitPhones(cell: string): string[] {
  return cell
    .split(PHONE_SEPARATOR)
    .map((p) => p.trim())
    .filter(Boolean)
}

/** Returns one message for each number in the phone cell that is not in the stored format. */
export function phoneProblems(cell: string): string[] {
  return splitPhones(cell)
    .filter((p) => !PHONE_FORMAT.test(p))
    .map((p) => `"${p}" is not + and digits, like +18175400108 (separate numbers with |)`)
}

/**
 * For the screen: "+18175400108" → "+1 (817) 540-0108". Numbers outside +1 have no fixed
 * grouping, so they show as stored. A menu choice stays at the end ("…;1").
 */
export function formatPhone(phone: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})(.*)$/.exec(phone)
  return m ? `+1 (${m[1]}) ${m[2]}-${m[3]}${m[4]}` : phone
}

const PHONE = /\+?\(?\d[\d ().-]{5,}\d/g
const EMAIL = /[^\s@,"]+@[^\s@,"]+\.[a-z]{2,}/i
const TIME_RANGE = /\b[0-2]\d[0-5]\d\s*[-–]\s*[0-2]\d[0-5]\d\b/g
const LINK = /\b(?:https?:\/\/|www\.)/i

/**
 * Finds plain phone numbers, emails and links in the committed contacts CSV. Returns one message
 * for each problem; an empty list means the file is safe to commit.
 */
export function findLeaks(text: string): string[] {
  const problems: string[] = []
  readContacts(text).forEach((c, i) => {
    const where = `row ${i + 2} (${c.name || 'no name'})`
    for (const col of SECRET_COLUMNS) {
      if (c[col] !== '' && !c[col].startsWith('~')) problems.push(`${where}: ${col} is not encoded`)
    }
    for (const col of COLUMNS) {
      if ((SECRET_COLUMNS as readonly string[]).includes(col)) continue
      const v = c[col]
      // 24-hour time ranges such as 0800-1700 are not phone numbers.
      const text = v.replace(TIME_RANGE, '')
      const phone = (text.match(PHONE) ?? []).some((m) => m.replace(/\D/g, '').length >= 7)
      if (phone || EMAIL.test(v) || LINK.test(v)) {
        problems.push(`${where}: ${col} has a plain phone number, email or link`)
      }
    }
  })
  return problems
}
