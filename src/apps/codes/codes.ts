import { parseCsv } from '../contacts/csv'

/** The columns of content/codes/codes.csv. */
export const CODE_COLUMNS = [
  'code',
  'group',
  'action',
  'description',
  'pay',
  'dues',
  'note',
  'source',
] as const

/** The two APFA tables: the DECS code list (table_70) and the table of common codes. */
export type CodeSource = 'decs' | 'common'

/** One line of the APFA tables: what a code means when it adds or removes a sequence. */
export interface CodeUse {
  /** The table the words come from: 'common' when the table of common codes has the code. */
  source: CodeSource
  /** 'Add', 'Removal', 'Both', or '' when the table does not say. */
  action: string
  description: string
  /** The words of the table, e.g. 'Paid', 'Unpaid (but Reserve credit)', 'VC Pay'. */
  pay: string
  /** The APFA dues obligation (only in the DECS table). */
  dues: string
  note: string
}

export interface DecsCode {
  code: string
  /** The group of the common codes table (ROTA, ETB, Sick, ...), or '' for other DECS codes. */
  group: string
  uses: CodeUse[]
}

/** Reads the CSV into codes, one per code, in file order. Throws when the header is wrong. */
export function readCodes(text: string): DecsCode[] {
  const [header, ...rows] = parseCsv(text)
  if (header?.join(',') !== CODE_COLUMNS.join(','))
    throw new Error(`codes.csv: the header must be ${CODE_COLUMNS.join(',')}`)
  const byCode = new Map<string, DecsCode>()
  for (const row of rows) {
    const [code, group, action, description, pay, dues, note, source] = row.map((c) => c.trim())
    if (!code) continue
    const key = normalize(code)
    let entry = byCode.get(key)
    if (!entry) {
      entry = { code, group, uses: [] }
      byCode.set(key, entry)
    }
    if (!entry.group) entry.group = group
    entry.uses.push({
      source: source === 'common' ? 'common' : 'decs',
      action,
      description,
      pay,
      dues,
      note,
    })
  }
  for (const entry of byCode.values()) entry.uses = mergeUses(entry.uses)
  return [...byCode.values()]
}

/** The fields that the DECS list can fill when the common table leaves them empty. */
const FILL = ['description', 'pay', 'dues', 'note'] as const

/**
 * One list from the two tables. When the table of common codes has the code, its lines come
 * first and its words win; the DECS line with the same meaning only fills the empty fields (the
 * dues obligation is only in the DECS list). A DECS line that is the same as no common line (a
 * second meaning of the code) stays.
 */
export function mergeUses(uses: CodeUse[]): CodeUse[] {
  const common = uses.filter((u) => u.source === 'common')
  const decs = uses.filter((u) => u.source === 'decs')
  if (common.length === 0) return decs
  const used = new Set<CodeUse>()
  const merged = common.map((c) => {
    // The DECS line for the same use: the same action with the same words, the same action, or
    // a DECS line for both actions.
    const match =
      decs.find((d) => d.action === c.action && d.description === c.description) ??
      decs.find((d) => d.action === c.action && !used.has(d)) ??
      decs.find((d) => d.action === 'Both' && (c.action === 'Add' || c.action === 'Removal'))
    if (!match) return c
    used.add(match)
    const out = { ...c }
    for (const f of FILL) if (!out[f]) out[f] = match[f]
    return out
  })
  return [...merged, ...decs.filter((d) => !used.has(d))]
}

/** The text of the search box as a code: no spaces, capitals. */
export function normalize(text: string): string {
  return text.replace(/\s+/g, '').toUpperCase()
}

/** How a pay value looks: paid, unpaid, another kind of pay, or not given. */
export type PayTone = 'paid' | 'unpaid' | 'other' | 'none'

export function payTone(pay: string): PayTone {
  // "* Paid" (see the note) and "Add: Paid" (the pay of the add only) read as "Paid".
  const p = pay
    .replace(/^\*\s*/, '')
    .replace(/^(Add|Removal):\s*(?!.*(Add|Removal):)/, '')
    .trim()
  if (!p) return 'none'
  if (/^unpaid/i.test(p)) return 'unpaid'
  if (/^paid/i.test(p)) return 'paid'
  return 'other'
}

export interface Search {
  /** The code that matches the text exactly, or null. */
  exact: DecsCode | null
  /** Other codes: codes that start with the text, then codes whose words have it. */
  more: DecsCode[]
}

/** Finds codes for the search box text. */
export function searchCodes(codes: DecsCode[], text: string): Search {
  const q = normalize(text)
  if (!q) return { exact: null, more: [] }
  const exact = codes.find((c) => normalize(c.code) === q) ?? null
  const starts = codes.filter((c) => c !== exact && normalize(c.code).startsWith(q))
  const words = text.trim().toLowerCase()
  const inWords =
    words.length >= 3
      ? codes.filter(
          (c) =>
            c !== exact &&
            !starts.includes(c) &&
            [c.group, ...c.uses.map((u) => u.description)].some((t) =>
              t.toLowerCase().includes(words),
            ),
        )
      : []
  return { exact, more: [...starts, ...inWords] }
}
