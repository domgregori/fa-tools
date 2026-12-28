/**
 * The HI1: the airline's monthly schedule screen, as fixed-width text.
 *
 * This file has no imports and no DOM: it reads the text of the screen (parseHi1) and turns
 * the times into minutes. The screen itself, the registry and the routing are elsewhere.
 */

/** "17.10" (hours.minutes, as on the HI1) → 1030 minutes. Returns NaN for anything else. */
export function toMinutes(hm: string): number {
  const m = /^(\d+)\.(\d{2})$/.exec(hm)
  if (!m) return NaN
  const minutes = Number(m[2])
  if (minutes >= 60) return NaN
  return Number(m[1]) * 60 + minutes
}

/** 1030 → "17:10"; 0 → "0:00"; negative → "-0:05". */
export function formatMinutes(min: number): string {
  if (!Number.isFinite(min)) return ''
  const sign = min < 0 ? '-' : ''
  const total = Math.floor(Math.abs(min))
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return `${sign}${hours}:${String(minutes).padStart(2, '0')}`
}

/** One "LABEL value" field of the header. */
export interface HeaderField {
  key: string
  value: string
  /** The 2-letter language of LANG, when the screen has it. */
  code?: string
}

/** The minutes of the SKED, STTL, ACT, GRTR and GTTL columns of one row. */
export interface Numbers {
  sked?: number
  sttl?: number
  act?: number
  grtr?: number
  gttl?: number
}

/** One flight of a sequence: "X3184" → mark "X", number "3184"; "-995" → mark "-". */
export interface Flight {
  raw: string
  mark: string
  number: string
}

/** A city of the TAFB line and its half days: "GRU 6" → { city: 'GRU', halfDays: 6 }. */
export interface Layover {
  city: string
  halfDays: number
}

/** A training class of a training sequence. */
export interface TrainingClass {
  day: number
  room: string
  from: string
  to: string
}

/** Codes of training sequences (FOS guide): they show in the RMV column. */
export const TRAINING_CODES = ['TI', 'TA', 'TO']

/** One row of the schedule part of the HI1, in file order. */
export type Entry =
  | { kind: 'off'; day: number; st: string }
  | { kind: 'duty'; day: number; st: string; name: string; from: string; to: string }
  | { kind: 'item'; day: number; st: string; name: string; numbers: Numbers }
  | {
      kind: 'sequence'
      seq: string
      firstDay: number
      lastDay: number
      st: string
      /** The removal code in the RMV column, or ''. */
      rmv: string
      /** The add code in the ADD column, or ''. */
      add: string
      /** "FA6", or ''. */
      position: string
      /** Every flight token of the sequence, in order. */
      flights: Flight[]
      /** The numbers of each row that has numbers, in order. */
      rows: Numbers[]
      /** The HI1 day of each row in rows (a continuation row has the day of the row before it). */
      rowDays: number[]
      /** The days that show RON. */
      ron: number[]
      /** Minutes, from the "AB x PT y" line. */
      ab?: number
      pt?: number
      /** Minutes, from the "<seq> EXP TAFB 59.28 GRU 6" line. */
      tafb?: number
      /** Cities and half days of the same line. */
      layovers: Layover[]
      /** For example "OPT EXCH - SEE LEG DETAIL". */
      notes: string[]
      /** Minutes of the sequence credit. */
      credit: number
      /** True when the sequence has a removal code (not a training code). */
      removed: boolean
      /** A training sequence: a training code (TI, TA, TO) or a class line. */
      training: boolean
      /** Training classes: "CL83 1430 TRG 1945" → { day, room: 'CL83', from: '1430', to: '1945' }. */
      classes: TrainingClass[]
      /** Times alone on a row ("26 61 TI 0917"), with their day. */
      times: { day: number; time: string }[]
      /** Other words of the first row, for example "CQ CLS 2". */
      info: string[]
    }

/** The parsed HI1 screen. */
export interface Hi1 {
  /** "31DEC26". */
  monthEnding: string
  /** "27DEC26/1406". */
  asOf: string
  /** "DFW", or ''. */
  base: string
  header: HeaderField[]
  /** In file order. */
  entries: Entry[]
  /** Non-blank lines the parser could not place (trimmed). */
  unread: string[]
  /** Minutes: the credit of every sequence that is not removed, plus the gttl of every item. */
  creditTotal: number
}

type Sequence = Extract<Entry, { kind: 'sequence' }>

interface Column {
  start: number
  end: number
}

interface Token {
  text: string
  start: number
  end: number
}

interface FieldRule {
  key: string
  pattern: RegExp
  value: (m: RegExpExecArray) => string
  code?: (m: RegExpExecArray) => string | undefined
}

const COLUMN_HEADER = /^\s*DD\s+ST\s+RMV/
const MONTH_ENDING = /MONTH ENDING\s+(\S+)\s+AS OF\s+(\S+)/
const PHONE = /\b\d{3}-\d{3}-\d{4}\b/
const PERSON = /\b\d{4,6}\s+\d{4,7}\s+([A-Z]{3})\s+\S+/
const NUMBER = String.raw`\d+\.\d{2}`
const NUMBER_TOKEN = /^\d+\.\d{2}$/
// A flight has a letter or a dash before the number (-995, X3184, D609, C1427, S101).
const FLIGHT_TOKEN = /^([A-Z-])(\d{1,5})$/
const POSITION_TOKEN = /^FA\d+$/
const DAY_ROW = /^\s?(\d{2})\s+(\d{2})\b/
const AB_LINE = new RegExp(String.raw`^\s+AB\s+(${NUMBER})\s+PT\s+(${NUMBER})`)
const TAFB_LINE = new RegExp(
  String.raw`^\s*(?:(\d+)\s+)?EXP\s+TAFB\s+(${NUMBER})((?:\s+[A-Z]{3}\s+\d+)*)\s*$`,
)
const CLASS_LINE = /^([A-Z]{1,3}\d+)\s+(\d{4})\s+TRG\s+(\d{4})$/
const TIME_ALONE = /^\d{4}$/
const DUTY_MIDDLE = /^([A-Z][A-Z ]*?)\s+(\d{4})\s+(\d{4})$/
const NOTE_LINE = /^[A-Za-z]/

/** The number columns, in the order of the column header line. */
const NUMBER_COLUMNS: { key: keyof Numbers; name: string }[] = [
  { key: 'sked', name: 'SKED' },
  { key: 'sttl', name: 'STTL' },
  { key: 'act', name: 'ACT' },
  { key: 'grtr', name: 'GRTR' },
  { key: 'gttl', name: 'GTTL' },
]

function numberField(key: string, label: string): FieldRule {
  const words = label.split(/\s+/).join(String.raw`\s+`)
  return {
    key,
    pattern: new RegExp(String.raw`\b${words}\s+(${NUMBER})`),
    value: (m) => m[1],
  }
}

/** The header fields, in the order they are looked for on each line. */
const HEADER_FIELDS: FieldRule[] = [
  { key: 'SC', pattern: /\bSC-(\S+)/, value: (m) => m[1] },
  { key: 'NWAV', pattern: /\bNWAV\b/, value: () => '' },
  { key: 'ASG', pattern: /\bASG\s+(\d+)/, value: (m) => m[1] },
  { key: 'SBY', pattern: /\bSBY\s+(\d+)/, value: (m) => m[1] },
  {
    key: 'RSVCOT',
    pattern: new RegExp(String.raw`\bRSVCOT\b(?:\s+(${NUMBER}))?`),
    value: (m) => m[1] ?? '',
  },
  { key: 'DO', pattern: /\bDO\s+(\S+)/, value: (m) => m[1] },
  numberField('PNC', 'PNC'),
  numberField('PROJ', 'PROJ'),
  numberField('GTD', 'GTD'),
  numberField('PPROJ', 'PPROJ'),
  numberField('PMAX', 'PMAX'),
  {
    key: 'TTS MMAX',
    pattern: new RegExp(String.raw`\b(?:TTS\s+)?MMAX\s+(${NUMBER})`),
    value: (m) => m[1],
  },
  numberField('MTHLY FLEX', 'MTHLY FLEX'),
  numberField('GUAR ORIG', 'GUAR ORIG'),
  numberField('ADJ', 'ADJ'),
  { key: 'PENDING', pattern: /\bPENDING\s+(\S+)/, value: (m) => m[1] },
  numberField('D EXP', 'D EXP'),
  numberField('I EXP', 'I EXP'),
  numberField('MISC EXP', 'MISC EXP'),
  numberField('TTL EXP', 'TTL EXP'),
  numberField('U/S', 'U/S'),
  numberField('H/G', 'H/G'),
  numberField('AVBL SK', 'AVBL SK'),
  numberField('SK USED MTD', 'SK USED MTD'),
  numberField('TTL SK USED', 'TTL SK USED'),
  numberField('SK M/U', 'SK M/U'),
  numberField('SK M/U MTD', 'SK M/U MTD'),
  numberField('SK RESTORAL', 'SK RESTORAL'),
  { key: 'PREM', pattern: /(?<!GUAR )\bPREM\s+(\S+)/, value: (m) => m[1] },
  {
    key: 'LANG',
    pattern: new RegExp(String.raw`\bLANG\s+(?:([A-Z]{2})\s+)?-\s+(${NUMBER})`),
    value: (m) => m[2],
    code: (m) => m[1] || undefined,
  },
  {
    key: 'LAST',
    pattern: /^LAST\b\s*(.*)$/,
    value: (m) => m[1].replace(/\s+/g, ' ').trim(),
  },
  {
    key: 'LOCKED',
    pattern: /^LOCKED\b\s*(.*)$/,
    value: (m) => m[1].replace(/\s+/g, ' ').trim(),
  },
]

/** The cleaned lines of the screen: no tabs, no non-ASCII, no trailing spaces. */
function readLines(text: string): string[] {
  const lines: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    // One space for each non-ASCII character and each tab keeps every column in place.
    const line = raw
      .replace(/[\u{80}-\u{10ffff}]/gu, ' ')
      .replace(/\t/g, ' ')
      .trimEnd()
    if (line.trim() === 'END OF DISPLAY') break
    lines.push(line)
  }
  return lines
}

interface HeaderRead {
  monthEnding: string
  asOf: string
  base: string
  header: HeaderField[]
  unread: string[]
}

/** Reads the lines before the column header line. Phone numbers and names are dropped. */
function readHeader(lines: string[]): HeaderRead {
  let monthEnding = ''
  let asOf = ''
  let base = ''
  const header: HeaderField[] = []
  const unread: string[] = []
  for (const line of lines) {
    if (!line.trim()) continue
    if (PHONE.test(line)) continue
    const person = PERSON.exec(line)
    if (person) {
      base = person[1]
      continue
    }
    let found = false
    const month = MONTH_ENDING.exec(line)
    if (month) {
      monthEnding = month[1]
      asOf = month[2]
      found = true
    }
    for (const rule of HEADER_FIELDS) {
      const m = rule.pattern.exec(line)
      if (!m) continue
      found = true
      const value = rule.value(m)
      const code = rule.code?.(m)
      // A field can show twice (Crew Portal: "PREM N" and "PREM 0.00"): one field, both values.
      const same = header.find((f) => f.key === rule.key)
      if (same) same.value = [same.value, value].filter(Boolean).join(' / ')
      else header.push(code ? { key: rule.key, value, code } : { key: rule.key, value })
    }
    if (!found) unread.push(line.trim())
  }
  return { monthEnding, asOf, base, header, unread }
}

/** The columns of the table, by the name token of the column header line. */
function parseColumns(line: string): Map<string, Column> {
  const columns = new Map<string, Column>()
  for (const m of line.matchAll(/\S+/g)) {
    const name = m[0]
    const start = m.index ?? 0
    if (!columns.has(name)) columns.set(name, { start, end: start + name.length })
  }
  return columns
}

function tokenize(line: string): Token[] {
  const tokens: Token[] = []
  for (const m of line.matchAll(/\S+/g)) {
    const start = m.index ?? 0
    tokens.push({ text: m[0], start, end: start + m[0].length })
  }
  return tokens
}

/** "X3184" → { raw, mark: 'X', number: '3184' }; "-995" → mark "-". */
function flightOf(token: string): Flight | null {
  const m = FLIGHT_TOKEN.exec(token)
  if (!m) return null
  return { raw: token, mark: m[1] ?? '', number: m[2] }
}

function lastSequence(entries: Entry[]): Sequence | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]
    if (e.kind === 'sequence') return e
  }
  return null
}

function findSequence(entries: Entry[], seq: string): Sequence | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]
    if (e.kind === 'sequence' && e.seq === seq) return e
  }
  return null
}

/** The credit of a sequence, in minutes: gttl, grtr, sttl, sked, in that order. */
function addRow(seq: Sequence, numbers: Numbers, day: number): void {
  seq.rows.push(numbers)
  seq.rowDays.push(day)
}

function sequenceCredit(rows: Numbers[]): number {
  const gttl = rows.filter((r) => r.gttl !== undefined)
  if (gttl.length > 0) return gttl[gttl.length - 1].gttl ?? 0
  const grtr = rows.filter((r) => r.grtr !== undefined)
  if (grtr.length > 0) return grtr.reduce((sum, r) => sum + (r.grtr ?? 0), 0)
  const sttl = rows.filter((r) => r.sttl !== undefined)
  if (sttl.length > 0) return sttl[sttl.length - 1].sttl ?? 0
  const sked = rows.filter((r) => r.sked !== undefined)
  if (sked.length > 0) return sked.reduce((sum, r) => sum + (r.sked ?? 0), 0)
  return 0
}

/** Reads the table lines after the column header line. */
function readTable(
  lines: string[],
  columns: Map<string, Column>,
): { entries: Entry[]; unread: string[] } {
  const entries: Entry[] = []
  const unread: string[] = []
  const seqCol = columns.get('SEQ')
  if (!seqCol) {
    for (const line of lines) if (line.trim()) unread.push(line.trim())
    return { entries, unread }
  }
  const rmvCol = columns.get('RMV')
  const addCol = columns.get('ADD')
  const skedCol = columns.get('SKED')
  const numberCols = NUMBER_COLUMNS.flatMap(({ key, name }) => {
    const c = columns.get(name)
    return c ? [{ key, end: c.end }] : []
  })
  const middleStart = seqCol.start - 1
  const numberStart = skedCol ? skedCol.start - 2 : Number.POSITIVE_INFINITY

  /** The numbers of a row, from the number tokens near the end of each number column. */
  function numbersOf(tokens: Token[]): Numbers {
    const numbers: Numbers = {}
    for (const t of tokens) {
      if (!NUMBER_TOKEN.test(t.text) || t.start < numberStart) continue
      let best: { key: keyof Numbers; diff: number } | null = null
      for (const c of numberCols) {
        const diff = Math.abs(t.end - c.end)
        if (diff <= 2 && (best === null || diff < best.diff)) best = { key: c.key, diff }
      }
      if (best) numbers[best.key] = toMinutes(t.text)
    }
    return numbers
  }

  /** The first number token of the line: the middle text ends before it. */
  function firstNumber(tokens: Token[]): Token | null {
    for (const t of tokens) {
      if (NUMBER_TOKEN.test(t.text) && t.start >= numberStart) return t
    }
    return null
  }

  /** A 1–3 letter code of the RMV or ADD column of the row. */
  function codeAt(tokens: Token[], col: Column | undefined): string {
    if (!col) return ''
    for (const t of tokens) {
      if (t.start < col.start - 1 || t.start > col.end) continue
      if (/^[A-Z]{1,3}$/.test(t.text)) return t.text
    }
    return ''
  }

  let open: Sequence | null = null
  let flightsClosed = false
  /** Times alone before a sequence starts (a training report time): they go to the next one. */
  let pendingTimes: { day: number; time: string }[] = []

  /** "CL83 1430 TRG 1945" → a class of the open sequence. */
  function addClass(text: string, day: number): boolean {
    const m = CLASS_LINE.exec(text.replace(/\s+/g, ' '))
    if (!m || !open) return false
    open.training = true
    open.classes.push({ day, room: m[1], from: m[2], to: m[3] })
    return true
  }

  for (const line of lines) {
    if (!line.trim()) continue
    const ts = tokenize(line)

    // "AB 17.10 PT 0.00": the time of the open sequence. It stays open for its TAFB and note.
    const ab = AB_LINE.exec(line)
    if (ab) {
      if (open) {
        open.ab = toMinutes(ab[1])
        open.pt = toMinutes(ab[2])
        flightsClosed = true
      } else {
        unread.push(line.trim())
      }
      continue
    }

    // "683 EXP TAFB 59.28 GRU 6": the TAFB and the layovers of sequence 683.
    const tafb = TAFB_LINE.exec(line)
    if (tafb) {
      // A training sequence has no number on its TAFB line: it is the open (or last) one.
      const seq = tafb[1] ? findSequence(entries, tafb[1]) : (open ?? lastSequence(entries))
      if (seq) {
        seq.tafb = toMinutes(tafb[2])
        seq.layovers = [...tafb[3].matchAll(/([A-Z]{3})\s+(\d+)/g)].map((m) => ({
          city: m[1],
          halfDays: Number(m[2]),
        }))
      } else {
        unread.push(line.trim())
      }
      continue
    }

    const day = DAY_ROW.exec(line)
    if (day) {
      const dayNumber = Number(day[1])
      const st = day[2]
      const rmv = codeAt(ts, rmvCol)
      const add = codeAt(ts, addCol)
      const numbers = numbersOf(ts)
      const numbered = Object.keys(numbers).length > 0
      const first = firstNumber(ts)
      const middle = line.slice(middleStart, first ? first.start : line.length).trim()
      const seqNumber = /^(\d+)\b/.exec(middle)
      const duty = DUTY_MIDDLE.exec(middle)
      const middleTokens = tokenize(middle)

      if (TIME_ALONE.test(middle)) {
        if (open && (rmv || add)) {
          open.lastDay = dayNumber
          open.times.push({ day: dayNumber, time: middle })
        } else {
          open = null
          flightsClosed = false
          pendingTimes.push({ day: dayNumber, time: middle })
        }
      } else if (open && CLASS_LINE.test(middle.replace(/\s+/g, ' '))) {
        open.lastDay = dayNumber
        addClass(middle, dayNumber)
      } else if (middle === '') {
        if (open && (rmv || add)) {
          // A blank middle with RMV/ADD codes continues the open sequence.
          open.lastDay = dayNumber
          if (numbered) addRow(open, numbers, dayNumber)
        } else {
          open = null
          flightsClosed = false
          entries.push({ kind: 'off', day: dayNumber, st })
        }
      } else if (seqNumber) {
        const flights: Flight[] = []
        const info: string[] = []
        let position = ''
        for (const t of middleTokens.slice(1)) {
          if (POSITION_TOKEN.test(t.text)) position = t.text
          else {
            const f = flightOf(t.text)
            if (f) flights.push(f)
            else info.push(t.text)
          }
        }
        const training = TRAINING_CODES.includes(rmv) || TRAINING_CODES.includes(add)
        const entry: Sequence = {
          kind: 'sequence',
          seq: seqNumber[1],
          firstDay: dayNumber,
          lastDay: dayNumber,
          st,
          rmv,
          add,
          position,
          flights,
          rows: numbered ? [numbers] : [],
          rowDays: numbered ? [dayNumber] : [],
          ron: [],
          layovers: [],
          notes: [],
          credit: 0,
          removed: rmv !== '' && !training,
          training,
          classes: [],
          times: pendingTimes,
          info: info.length > 0 ? [info.join(' ')] : [],
        }
        pendingTimes = []
        entries.push(entry)
        open = entry
        flightsClosed = false
      } else if (middle === 'RON') {
        if (open) {
          open.lastDay = dayNumber
          open.ron.push(dayNumber)
          if (numbered) addRow(open, numbers, dayNumber)
        } else {
          unread.push(line.trim())
        }
      } else if (middleTokens.length > 0 && flightOf(middleTokens[0].text)) {
        // Flight tokens with no sequence number: the open sequence continues.
        if (open) {
          open.lastDay = dayNumber
          for (const t of middleTokens) {
            const f = flightOf(t.text)
            if (f) open.flights.push(f)
          }
          if (numbered) addRow(open, numbers, dayNumber)
        } else {
          unread.push(line.trim())
        }
      } else if (duty) {
        open = null
        flightsClosed = false
        entries.push({
          kind: 'duty',
          day: dayNumber,
          st,
          name: duty[1].replace(/\s+/g, ' ').trim(),
          from: duty[2],
          to: duty[3],
        })
      } else if (/^[A-Za-z]/.test(middle)) {
        open = null
        flightsClosed = false
        entries.push({
          kind: 'item',
          day: dayNumber,
          st,
          name: middle.replace(/\s+/g, ' '),
          numbers,
        })
      } else {
        unread.push(line.trim())
      }
      continue
    }

    // A note of the last sequence: a line at column 0 that starts with a letter.
    if (NOTE_LINE.test(line)) {
      const seq = lastSequence(entries)
      if (seq) seq.notes.push(line.trim())
      else unread.push(line.trim())
      continue
    }

    // A row that starts with spaces and has flights and/or numbers: a continuation row.
    if (/^\s/.test(line)) {
      if (addClass(line.trim(), open?.lastDay ?? 0)) continue
      const flights = ts.map((t) => flightOf(t.text)).filter((f): f is Flight => f !== null)
      const numbers = numbersOf(ts)
      const numbered = Object.keys(numbers).length > 0
      if (flights.length > 0 || numbered) {
        if (open && !flightsClosed) {
          open.flights.push(...flights)
          if (numbered) addRow(open, numbers, open.lastDay)
        } else if (!open) {
          unread.push(line.trim())
        }
        continue
      }
    }

    unread.push(line.trim())
  }

  for (const p of pendingTimes) unread.push(`${String(p.day).padStart(2, '0')} ${p.time}`)
  for (const e of entries) {
    if (e.kind === 'sequence') e.credit = sequenceCredit(e.rows)
  }
  return { entries, unread }
}

/**
 * Reads the HI1 screen text. Throws Error('Not an HI1') when there is no "MONTH ENDING" line
 * and no " DD ST" column header line.
 */
export function parseHi1(text: string): Hi1 {
  const lines = readLines(text)
  const startsAt = lines.findIndex((line) => line.startsWith('MONTH ENDING'))
  const shown = startsAt === -1 ? lines : lines.slice(startsAt)
  const columnAt = shown.findIndex((line) => COLUMN_HEADER.test(line))
  if (startsAt === -1 && columnAt === -1) throw new Error('Not an HI1')

  const headerLines = columnAt === -1 ? shown : shown.slice(0, columnAt)
  const header = readHeader(headerLines)
  let entries: Entry[] = []
  const unread = [...header.unread]
  if (columnAt !== -1) {
    const table = readTable(shown.slice(columnAt + 1), parseColumns(shown[columnAt]))
    entries = table.entries
    unread.push(...table.unread)
  }

  let creditTotal = 0
  for (const e of entries) {
    if (e.kind === 'sequence' && !e.removed) creditTotal += e.credit
    if (e.kind === 'item') creditTotal += e.numbers.gttl ?? 0
  }

  return {
    monthEnding: header.monthEnding,
    asOf: header.asOf,
    base: header.base,
    header: header.header,
    entries,
    unread,
    creditTotal,
  }
}
