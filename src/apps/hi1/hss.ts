/**
 * The HSS (also called HI3): the detail screen of one sequence, as text.
 *
 * This file has no DOM: it reads the text of the screen (parseHss) and checks the pay
 * guarantees (checkRigs). The screen itself, the registry and the routing are elsewhere.
 */
import { toMinutes } from './hi1'

/** One flight row of a sequence (SKB, SKD or ACT). */
export interface HssLeg {
  /** SKB and SKD rows are 'sked'; ACT rows are 'act'. */
  kind: 'sked' | 'act'
  /** DT: the day of the month. */
  day: number
  /** EQ, for example '83'. */
  equipment: string
  /** The flight number, for example '3184'. */
  flight: string
  from: string
  /** Departure time, for example '1140'. */
  dep: string
  to: string
  /** Arrival time, for example '1354'. */
  arr: string
  /** A 2-letter AC column code before the FLY number, for example 'RS' or 'VE'; else ''. */
  code: string
  /** The airline code glued to the FLY number ("2.22AA" → 'AA'): a deadhead leg; else ''. */
  deadhead: string
  /** True when the row has the word CXLD. */
  cancelled: boolean
  /** Minutes. */
  fly?: number
  /** Minutes. */
  gtr?: number
  /** Minutes. */
  grd?: number
  /** Words after the numbers, for example 'AIR' or '03'; else ''. */
  extra: string
}

/** One duty period of the sequence. */
export interface DutyPeriod {
  legs: HssLeg[]
  /** Minutes, from "D/P GTR 4.25" or "D/P SKD 5.08". */
  value: number
  valueKind: 'GTR' | 'SKD'
  /** Minutes, from "P/C 0.35G". */
  pc: number
  /** The letter after the P/C number ('G', 'D', 'E', 'F'), else ''. */
  pcCode: string
  /** Minutes, from "TL 5.00". */
  tl: number
  /** "HALF DAY COUNT GRU  6". */
  halfDays?: { city: string; count: number }
  /** Minutes, from "SKD ONDUTY 10.20 ODL  38.45 NR". */
  skdOnDuty?: number
  skdOdl?: number
  /** Minutes, from "ACT ONDUTY  9.38 ODL  39.27 ...". */
  actOnDuty?: number
  actOdl?: number
  /** "SI 1945/05 RLS 0723/06" → '1945/05', '0723/06'. */
  signIn?: string
  release?: string
}

/** The parsed HSS screen of one sequence. */
export interface Hss {
  /** 'SEQ 2545 BASE DFW SEL 1234 ...'. */
  seq: string
  base: string
  sel: string
  /** The word DOM or INT on the first line, else ''. */
  scope: 'DOM' | 'INT' | ''
  /** The token after DOM/INT ('777', '320', '737'), else ''. */
  equipment: string
  /** Other words of the first line and lines that are only flags ('ORG SCH', 'LPAY', 'IPD'). */
  flags: string[]
  /** Lines like "PO LANGUAGE REQUIREMENTS OK" (trimmed). */
  languages: string[]
  /** 'FA8', 'FA5': only the position, never the name, the employee number or the language. */
  positions: string[]
  /** "ETB-N  TTS-Y  REDFLAG-N". */
  sources: { etb?: boolean; tts?: boolean; redFlag?: boolean }
  duties: DutyPeriod[]
  /** 'TAXABLE EXP', 'EXP', 'D EXP', 'I EXP' in file order (minutes). */
  expenses: { key: string; value: number }[]
  /** Minutes, from "U/S 0.00". */
  understaffing?: number
  /** Minutes, from "AB SEQ 5.00". */
  abSeq?: number
  /** "SEQ GTR 4.25 P/C 0.35 TL 5.00 PTL 5.00 TAFB 8.21". */
  total?: { kind: 'GTR' | 'SKD'; value: number; pc: number; tl: number; ptl: number; tafb: number }
  /** Non-blank lines that could not be placed (trimmed). */
  unread: string[]
}

/** The pay guarantees check of one sequence. */
export interface RigCheck {
  /** Sum of dutyFlying: value plus the P/C when the P/C code is D. */
  flying: number
  /** 300 × number of duty periods. */
  minDay: number
  /** Sum of the duty max of flying and half the on-duty time. */
  dutyRig: number
  /** floor(TAFB / 3.5). */
  tripRig: number
  greatest: number
  greatestName: 'flying' | 'minDay' | 'dutyRig' | 'tripRig'
  /** total.tl. */
  tl: number
  /** tl - greatest. */
  diff: number
  /** Each non-cancelled ACT leg with more than 2:30 of ground time. */
  sit: { city: string; ground: number; pay: number }[]
  /** Sum of sit[].pay. */
  sitPay: number
}

const NUMBER = String.raw`\d+\.\d{2}`
const HSS_LINE = /^\s*SEQ\s+(\d+)\s+BASE\s+([A-Z]{3})/
const HEADER_LINE = /^\s*SEQ\s+(\d+)\s+BASE\s+([A-Z]{3})(?:\s+SEL\s+(\S+))?\s*(.*)$/
const LEG_LINE =
  /^(SKB|SKD|ACT)\s+(\d{2})\s+(\S+)\s+(\d{1,5})\s+([A-Z]{3})\s+(\d{4})\s+(?:[A-Z]\s+)?([A-Z]{3})\s+(\d{4})\b(.*)$/
const DUTY_LINE = new RegExp(
  String.raw`^D\/P\s+(GTR|SKD)\s+(${NUMBER})\s+P\/C\s+(${NUMBER})([A-Z]?)\s+TL\s+(${NUMBER})`,
)
const HALF_DAY_LINE = /^HALF DAY COUNT\s+([A-Z]{3})\s+(\d+)/
const ON_DUTY_LINE = new RegExp(
  String.raw`^(SKD|ACT)\s+ONDUTY\s+(${NUMBER})(?:\s+ODL\s+(${NUMBER}))?`,
)
const SIGN_IN_LINE = /\bSI\s+(\d{4}\/\d{2})\s+RLS\s+(\d{4}\/\d{2})/
const EXPENSE_LINE = new RegExp(String.raw`\b(TAXABLE EXP|D EXP|I EXP|EXP)\s+(${NUMBER})`, 'g')
const UNDERSTAFFING_LINE = new RegExp(String.raw`^U\/S\s+(${NUMBER})`)
const AB_SEQ_LINE = new RegExp(String.raw`^AB SEQ\s+(${NUMBER})`)
const TOTAL_LINE = new RegExp(
  String.raw`^SEQ\s+(GTR|SKD)\s+(${NUMBER})\s+P\/C\s+(${NUMBER})\s+TL\s+(${NUMBER})\s+PTL\s+(${NUMBER})\s+TAFB\s+(${NUMBER})`,
)
const SOURCES_LINE = /^ETB-([YN])\s+TTS-([YN])\s+REDFLAG-([YN])/
const FLAGS_LINE = /^[A-Z]+(?:\s+[A-Z]+)*$/

/** The cleaned lines: no tabs, no non-ASCII, no trailing spaces. */
function readLines(text: string): string[] {
  return text.split(/\r?\n/).map((raw) =>
    raw
      .replace(/[\u{80}-\u{10ffff}]/gu, ' ')
      .replace(/\t/g, ' ')
      .trimEnd(),
  )
}

/** A fresh duty period, waiting for its D/P line. */
function newDuty(): DutyPeriod {
  return { legs: [], value: 0, valueKind: 'GTR', pc: 0, pcCode: '', tl: 0 }
}

/** Reads a row of one flight: "SKB 31 91 2912 DFW 2046 LEX 2355 VE 2.09 6.09". */
function readLeg(m: RegExpExecArray): HssLeg {
  const kind: HssLeg['kind'] = m[1] === 'ACT' ? 'act' : 'sked'
  const rest = m[9] ?? ''
  const cancelled = /\bCXLD\b/.test(rest)
  const numberMatches = [...rest.matchAll(/\d{1,2}\.\d{2}/g)]
  const numbers = numberMatches.map((n) => toMinutes(n[0]))
  const first = numberMatches[0]
  const prefix = first ? rest.slice(0, first.index ?? 0) : rest
  let code = ''
  for (const word of prefix.split(/\s+/)) {
    if (/^[A-Z]{2}$/.test(word)) {
      code = word
      break
    }
  }
  let deadhead = ''
  for (const n of numberMatches) {
    const after = rest.slice((n.index ?? 0) + n[0].length)
    const glue = /^([A-Z]+)/.exec(after)
    if (glue) {
      deadhead = glue[1]
      break
    }
  }
  const tail = first ? rest.slice(first.index ?? 0) : ''
  const words = tail.replace(/\d{1,2}\.\d{2}[A-Z]*/g, ' ').split(/\s+/)
  const extra = words.filter((w) => w !== '' && w !== 'CXLD').join(' ')

  const leg: HssLeg = {
    kind,
    day: Number(m[2]),
    equipment: m[3],
    flight: m[4],
    from: m[5],
    dep: m[6],
    to: m[7],
    arr: m[8],
    code,
    deadhead,
    cancelled,
    extra,
  }
  if (cancelled) {
    if (numbers.length > 0) leg.fly = numbers[0]
  } else if (kind === 'sked') {
    if (numbers.length > 0) leg.fly = numbers[0]
    if (numbers.length > 1) leg.grd = numbers[1]
  } else {
    if (numbers.length > 0) leg.fly = numbers[0]
    if (numbers.length > 1) leg.gtr = numbers[1]
    if (numbers.length > 2) leg.grd = numbers[2]
  }
  return leg
}

/**
 * Reads the HSS screen text. Throws Error('Not an HSS') when there is no line matching
 * /^\s*SEQ\s+\d+\s+BASE\s+[A-Z]{3}/.
 */
export function parseHss(text: string): Hss {
  const lines = readLines(text)
  const start = lines.findIndex((line) => HSS_LINE.test(line))
  if (start === -1) throw new Error('Not an HSS')

  const header = HEADER_LINE.exec(lines[start])
  if (!header) throw new Error('Not an HSS')
  const h: Hss = {
    seq: header[1],
    base: header[2],
    sel: header[3] ?? '',
    scope: '',
    equipment: '',
    flags: [],
    languages: [],
    positions: [],
    sources: {},
    duties: [],
    expenses: [],
    unread: [],
  }

  // The first line after SEL: "ORG SCH DOM 777", "INT 777 LPAY", or both.
  const rest = (header[4] ?? '').split(/\s+/).filter(Boolean)
  const scopeAt = rest.findIndex((word) => word === 'DOM' || word === 'INT')
  if (scopeAt === -1) {
    const all = rest.join(' ').trim()
    if (all) h.flags.push(all)
  } else {
    h.scope = rest[scopeAt] === 'DOM' ? 'DOM' : 'INT'
    h.equipment = rest[scopeAt + 1] ?? ''
    const before = rest.slice(0, scopeAt).join(' ').trim()
    const after = rest
      .slice(scopeAt + 2)
      .join(' ')
      .trim()
    if (before) h.flags.push(before)
    if (after) h.flags.push(after)
  }

  let current: DutyPeriod | null = null
  /** True after the current duty period's D/P line: the next leg row starts a new one. */
  let closed = false

  for (const raw of lines.slice(start + 1)) {
    const line = raw.trim()
    if (!line) continue

    // Privacy: only the position of a crew line is kept.
    if (/^FA\d+\b/.test(line) || line.includes('EMP NBR')) {
      const position = /^FA\d+/.exec(line)
      if (position) h.positions.push(position[0])
      continue
    }

    if (line.startsWith('DT EQ')) continue

    const legMatch = LEG_LINE.exec(line)
    if (legMatch) {
      if (!current || closed) {
        current = newDuty()
        h.duties.push(current)
        closed = false
      }
      current.legs.push(readLeg(legMatch))
      continue
    }

    let used = false

    const duty = DUTY_LINE.exec(line)
    if (duty && current) {
      current.value = toMinutes(duty[2])
      current.valueKind = duty[1] === 'SKD' ? 'SKD' : 'GTR'
      current.pc = toMinutes(duty[3])
      current.pcCode = duty[4] ?? ''
      current.tl = toMinutes(duty[5])
      closed = true
      used = true
    }

    const halfDay = HALF_DAY_LINE.exec(line)
    if (halfDay && current) {
      current.halfDays = { city: halfDay[1], count: Number(halfDay[2]) }
      used = true
    }

    const onDuty = ON_DUTY_LINE.exec(line)
    if (onDuty && current) {
      if (onDuty[1] === 'SKD') {
        current.skdOnDuty = toMinutes(onDuty[2])
        if (onDuty[3]) current.skdOdl = toMinutes(onDuty[3])
      } else {
        current.actOnDuty = toMinutes(onDuty[2])
        if (onDuty[3]) current.actOdl = toMinutes(onDuty[3])
      }
      used = true
    }

    const signIn = SIGN_IN_LINE.exec(line)
    if (signIn && current) {
      current.signIn = signIn[1]
      current.release = signIn[2]
      used = true
    }

    for (const expense of line.matchAll(EXPENSE_LINE)) {
      h.expenses.push({ key: expense[1], value: toMinutes(expense[2]) })
      used = true
    }

    const understaffing = UNDERSTAFFING_LINE.exec(line)
    if (understaffing) {
      h.understaffing = toMinutes(understaffing[1])
      used = true
    }

    const abSeq = AB_SEQ_LINE.exec(line)
    if (abSeq) {
      h.abSeq = toMinutes(abSeq[1])
      used = true
    }

    const total = TOTAL_LINE.exec(line)
    if (total) {
      h.total = {
        kind: total[1] === 'SKD' ? 'SKD' : 'GTR',
        value: toMinutes(total[2]),
        pc: toMinutes(total[3]),
        tl: toMinutes(total[4]),
        ptl: toMinutes(total[5]),
        tafb: toMinutes(total[6]),
      }
      used = true
    }

    const sources = SOURCES_LINE.exec(line)
    if (sources) {
      h.sources = {
        etb: sources[1] === 'Y',
        tts: sources[2] === 'Y',
        redFlag: sources[3] === 'Y',
      }
      used = true
    }

    if (line.includes('LANGUAGE REQUIREMENTS')) {
      h.languages.push(line)
      used = true
    }

    if (!used && FLAGS_LINE.test(line)) {
      h.flags.push(line)
      used = true
    }

    if (!used) h.unread.push(line)
  }

  return h
}

/** True when the text has a line matching /^\s*SEQ\s+\d+\s+BASE\s+[A-Z]{3}/. */
export function isHss(text: string): boolean {
  return readLines(text).some((line) => HSS_LINE.test(line))
}

/** Returns undefined when the HSS has no total line or no duty periods. */
export function checkRigs(h: Hss): RigCheck | undefined {
  if (!h.total || h.duties.length === 0) return undefined

  const dutyFlying = (dp: DutyPeriod) => dp.value + (dp.pcCode === 'D' ? dp.pc : 0)
  let flying = 0
  let dutyRig = 0
  const sit: RigCheck['sit'] = []
  for (const dp of h.duties) {
    const df = dutyFlying(dp)
    flying += df
    const onDuty = Math.max(dp.skdOnDuty ?? 0, dp.actOnDuty ?? 0)
    dutyRig += Math.max(df, Math.floor(onDuty / 2))
    for (const leg of dp.legs) {
      if (leg.kind === 'act' && !leg.cancelled && leg.grd !== undefined && leg.grd > 150) {
        sit.push({ city: leg.to, ground: leg.grd, pay: Math.floor((leg.grd - 150) / 2) })
      }
    }
  }
  const minDay = 300 * h.duties.length
  const tripRig = Math.floor(h.total.tafb / 3.5)

  let greatest = flying
  let greatestName: RigCheck['greatestName'] = 'flying'
  const consider = (name: RigCheck['greatestName'], value: number) => {
    if (value > greatest) {
      greatest = value
      greatestName = name
    }
  }
  consider('minDay', minDay)
  consider('dutyRig', dutyRig)
  consider('tripRig', tripRig)

  const sitPay = sit.reduce((sum, s) => sum + s.pay, 0)
  return {
    flying,
    minDay,
    dutyRig,
    tripRig,
    greatest,
    greatestName,
    tl: h.total.tl,
    diff: h.total.tl - greatest,
    sit,
    sitPay,
  }
}
