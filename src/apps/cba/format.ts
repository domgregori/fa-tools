export interface CbaBlock {
  kind: 'para' | 'table' | 'pre'
  /** Full address of a labeled paragraph, for example '11.F.1'; undefined for plain paragraphs, tables, pre. */
  id?: string
  /** The address of the nearest labeled paragraph this block belongs to ('' = section level). */
  owner: string
  /** As written: 'F', '1', 'b', 'iv'; undefined when there is no label. */
  label?: string
  /** 0 for section-level plain text; 1–4 for labeled paragraphs and their plain paragraphs/tables. */
  level: number
  /** para: joined text without the label; pre: the lines as written. */
  text: string
  /** table only: header cells and rows of cells. */
  header?: string[]
  rows?: string[][]
  handBuilt?: boolean
}

export interface CbaSection {
  id: string
  title: string
  source: string
  updated: string
  changes: string[]
  blocks: CbaBlock[]
}

const MULTI_ROMAN = new Set([
  'ii',
  'iii',
  'iv',
  'vi',
  'vii',
  'viii',
  'ix',
  'xi',
  'xii',
  'xiii',
  'xiv',
  'xv',
  'xvi',
  'xvii',
  'xviii',
  'xix',
  'xx',
])

const LABEL_RE = /^([A-Za-z0-9]+)\.(?:[ \t]+)/
const HYPHEN_END = /\p{L}-$/u
const SEPARATOR_CELL = /^:?-+:?$/
const HAND_BUILT = '<!-- hand-built -->'

function unquote(value: string): string {
  const text = value.trim()
  if (text.length >= 2) {
    const first = text[0]
    const last = text[text.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return text.slice(1, -1).replace(/\\(["'\\])/g, '$1')
    }
  }
  return text
}

function parseInlineList(body: string): string[] {
  const result: string[] = []
  let current = ''
  let quote = ''
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]
    if (quote) {
      current += ch
      if (ch === '\\' && i + 1 < body.length) {
        current += body[i + 1]
        i++
      } else if (ch === quote) {
        quote = ''
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
    } else if (ch === ',') {
      result.push(unquote(current))
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim() !== '' || result.length > 0) result.push(unquote(current))
  return result
}

function parseFrontMatter(lines: string[]): { meta: Record<string, string>; changes: string[] } {
  const meta: Record<string, string> = {}
  let changes: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const match = /^([A-Za-z][A-Za-z0-9_-]*):(.*)$/.exec(lines[i])
    if (!match) continue

    const key = match[1]
    const value = match[2].trim()

    if (key !== 'changes') {
      meta[key] = unquote(value)
      continue
    }

    if (value === '[]') {
      changes = []
    } else if (value === '') {
      const list: string[] = []
      let j = i + 1
      for (; j < lines.length; j++) {
        const item = /^\s*-\s*(.*)$/.exec(lines[j])
        if (item) {
          list.push(unquote(item[1]))
        } else if (lines[j].trim() !== '') {
          break
        }
      }
      changes = list
      i = j - 1
    } else if (value.startsWith('[') && value.endsWith(']')) {
      changes = parseInlineList(value.slice(1, -1))
    } else {
      changes = [unquote(value)]
    }
  }

  return { meta, changes }
}

function joinPara(lines: string[]): string {
  let out = ''
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    if (!out) out = line
    else if (HYPHEN_END.test(out)) out += line
    else out += ' ' + line
  }
  return out
}

function splitTableRow(line: string): string[] {
  let text = line.trim()
  if (text.startsWith('|')) text = text.slice(1)
  if (text.endsWith('|')) text = text.slice(0, -1)
  return text.split('|').map((cell) => cell.trim())
}

function parseTableLines(lines: string[]): { header: string[]; rows: string[][] } {
  const parsed = lines.map((line) => line.trim()).filter((line) => line.length > 0)
  let header: string[] = []
  const rows: string[][] = []

  for (let i = 0; i < parsed.length; i++) {
    const cells = splitTableRow(parsed[i])
    if (cells.every((cell) => SEPARATOR_CELL.test(cell))) continue
    if (i === 0) header = cells
    else rows.push(cells)
  }

  return { header, rows }
}

function fenceKind(line: string): 'table' | 'text' | null {
  const trimmed = line.trim()
  if (/^```table(?:\s|$)/.test(trimmed)) return 'table'
  if (/^```text(?:\s|$)/.test(trimmed)) return 'text'
  return null
}

function parseSectionBody(lines: string[], start: number, sectionId: string): CbaBlock[] {
  const blocks: CbaBlock[] = []
  const openLabels: Array<string | undefined> = [
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
  ]
  let lastLevel3: string | undefined
  let lastLevel4: string | undefined
  // A numbered list that starts again at '1.' inside a lettered paragraph (for example the PBS
  // properties 1–53 inside 10.D.13.d) is nested: its items are '10.D.13.d.1' and so on.
  let nested: { base: string; last: number; current: string } | null = null

  function classifyLabel(token: string): number | null {
    if (/^[A-Z]$/.test(token)) return 1
    // Definitions go on past Z with doubled letters: AA., BB., … HH., AAA.
    if (/^([A-Z])\1{1,2}$/.test(token)) return 1
    if (/^[1-9][0-9]?$/.test(token)) return 2
    if (/^[a-z]$/.test(token)) {
      if (token === 'i') return lastLevel3 === 'h' ? 3 : 4
      if (token === 'v') return lastLevel4 === 'iv' ? 4 : 3
      if (token === 'x') return lastLevel4 === 'ix' ? 4 : 3
      return 3
    }
    if (/^[a-z]+$/.test(token) && MULTI_ROMAN.has(token)) return 4
    return null
  }

  function setLabel(level: number, label: string): void {
    for (let l = level; l <= 4; l++) openLabels[l] = undefined
    if (level <= 2) {
      lastLevel3 = undefined
      lastLevel4 = undefined
    } else if (level === 3) {
      lastLevel3 = label
      lastLevel4 = undefined
    } else {
      lastLevel4 = label
    }
    openLabels[level] = label
  }

  function address(level: number): string {
    const parts = [sectionId]
    for (let l = 1; l <= level; l++) {
      const label = openLabels[l]
      if (label !== undefined) parts.push(label)
    }
    return parts.join('.')
  }

  function currentOwner(): { owner: string; level: number } {
    if (nested) return { owner: nested.current, level: 4 }
    for (let l = 4; l >= 1; l--) {
      if (openLabels[l] !== undefined) return { owner: address(l), level: l }
    }
    return { owner: '', level: 0 }
  }

  function flushPara(rawLines: string[]): void {
    if (rawLines.length === 0) return
    const paraLines = rawLines.map((line) => line.trim())
    const first = paraLines[0]

    if (!first.startsWith('(')) {
      const match = LABEL_RE.exec(first)
      if (match) {
        const label = match[1]
        const level = classifyLabel(label)
        if (level === 2) {
          const n = Number(label)
          const startsNested =
            !nested && n === 1 && openLabels[2] !== undefined && openLabels[3] !== undefined
          if (startsNested || (nested && n === nested.last + 1)) {
            const base = nested ? nested.base : currentOwner().owner
            const id = `${base}.${label}`
            nested = { base, last: n, current: id }
            const text = joinPara([first.slice(match[0].length), ...paraLines.slice(1)])
            blocks.push({ kind: 'para', id, owner: id, label, level: 4, text })
            return
          }
        }
        if (level !== null) nested = null
        if (level !== null) {
          setLabel(level, label)
          const id = address(level)
          const restFirst = first.slice(match[0].length)
          const text = joinPara([restFirst, ...paraLines.slice(1)])
          blocks.push({ kind: 'para', id, owner: id, label, level, text })
          return
        }
      }
    }

    const { owner, level } = currentOwner()
    blocks.push({ kind: 'para', owner, level, text: joinPara(paraLines) })
  }

  let i = start
  let paraLines: string[] = []
  let pendingHandBuilt = false

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      flushPara(paraLines)
      paraLines = []
      i++
      continue
    }

    if (trimmed === HAND_BUILT) {
      flushPara(paraLines)
      paraLines = []
      pendingHandBuilt = true
      i++
      continue
    }

    const fence = fenceKind(trimmed)
    if (fence) {
      flushPara(paraLines)
      paraLines = []
      const inner: string[] = []
      i++
      while (i < lines.length) {
        if (lines[i].trim() === '```') {
          i++
          break
        }
        inner.push(lines[i])
        i++
      }

      const { owner, level } = currentOwner()
      if (fence === 'table') {
        const { header, rows } = parseTableLines(inner)
        const block: CbaBlock = { kind: 'table', owner, level, text: '', header, rows }
        if (pendingHandBuilt) block.handBuilt = true
        blocks.push(block)
      } else {
        blocks.push({ kind: 'pre', owner, level, text: inner.join('\n') })
      }
      pendingHandBuilt = false
      continue
    }

    pendingHandBuilt = false
    paraLines.push(line)
    i++
  }

  flushPara(paraLines)
  return blocks
}

export function parseSection(markdown: string): CbaSection {
  const text = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const lines = text.split('\n')

  let frontStart = -1
  let frontEnd = -1
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== '---') continue
    if (frontStart === -1) frontStart = i
    else {
      frontEnd = i
      break
    }
  }

  const frontLines: string[] = []
  let bodyStart = 0
  if (frontStart !== -1 && frontEnd !== -1) {
    for (let i = frontStart + 1; i < frontEnd; i++) frontLines.push(lines[i])
    bodyStart = frontEnd + 1
  }

  const { meta, changes } = parseFrontMatter(frontLines)
  for (const key of ['id', 'title', 'updated']) {
    if (meta[key] === undefined || meta[key].trim() === '') {
      throw new Error(`Missing required front matter key: ${key}`)
    }
  }

  const id = meta.id
  return {
    id,
    title: meta.title,
    source: meta.source ?? '',
    updated: meta.updated,
    changes,
    blocks: parseSectionBody(lines, bodyStart, id),
  }
}

/** The id of the Implementation Timeline, shown between the sections and the Letters. */
export const TIMELINE_ID = 'IT'

export function sectionOrder(id: string): number {
  if (id === TIMELINE_ID) return 99
  const letter = /^L([0-9]+)$/.exec(id)
  if (letter) return 100 + Number(letter[1])
  const number = Number(id)
  if (/^[0-9]+$/.test(id) && Number.isFinite(number)) return number
  return 9999
}

export function resolveRef(
  sections: CbaSection[],
  ref: string,
): { section: CbaSection; id: string } | null {
  const trimmed = ref.trim()
  if (!trimmed) return null
  const parts = trimmed.split('.').filter((part) => part.length > 0)
  if (parts.length === 0) return null

  const sectionId = parts[0]
  const section = sections.find((item) => item.id === sectionId)
  if (!section) return null
  if (parts.length === 1) return { section, id: section.id }

  const existing = new Set<string>()
  for (const block of section.blocks) {
    if (block.id) existing.add(block.id)
  }

  for (let n = parts.length - 1; n >= 1; n--) {
    const candidate = [sectionId, ...parts.slice(1, n + 1)].join('.')
    if (existing.has(candidate)) return { section, id: candidate }
  }
  return { section, id: section.id }
}

const ROMAN_PART = 'xx|xix|xviii|xvii|xvi|xv|xiv|xiii|xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i'
const PART = `(?:[A-Z]|[1-9][0-9]?|${ROMAN_PART}|[a-z])`
const ADDRESS = `(?:L[0-9]+|[0-9]+)(?:\\.${PART})*`

export const REF_PATTERN: RegExp = new RegExp(`\\bCBA[ \\t]+(${ADDRESS})(?![A-Za-z0-9])`, 'g')

export function splitRefs(text: string): Array<{ text: string } | { text: string; ref: string }> {
  const parts: Array<{ text: string } | { text: string; ref: string }> = []
  const pattern = new RegExp(REF_PATTERN.source, REF_PATTERN.flags)
  let last = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ text: match[0], ref: match[1] })
    last = match.index + match[0].length
  }

  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

const SNIPPET_MAX = 140

function makeSnippet(text: string, matchIndex: number, matchLength: number): string {
  if (text.length <= SNIPPET_MAX) return text

  // Leave one character at each cut end for '…'.
  const contentMax = SNIPPET_MAX - 2
  const before = Math.max(0, Math.floor((contentMax - matchLength) / 2))
  let start = Math.max(0, matchIndex - before)
  let end = start + contentMax
  if (end > text.length) {
    end = text.length
    start = Math.max(0, end - contentMax)
  }

  // Use the spare character at an end that is not cut.
  if (start === 0 && end < text.length) end = Math.min(text.length, end + 1)
  else if (end === text.length && start > 0) start = Math.max(0, start - 1)

  const left = start > 0 ? '…' : ''
  const right = end < text.length ? '…' : ''
  return left + text.slice(start, end) + right
}

/**
 * '/r <pattern>' → a case-insensitive RegExp; another query → undefined (word search);
 * '/r' with an empty or invalid pattern → null (no results).
 */
export function parseRegexQuery(query: string): RegExp | null | undefined {
  const match = /^\/r(?:\s+(.*))?$/s.exec(query.trimStart())
  if (!match) return undefined
  const pattern = (match[1] ?? '').trim()
  if (!pattern) return null
  try {
    return new RegExp(pattern, 'iu')
  } catch {
    return null
  }
}

/** A piece of a search snippet: `hit` when it matches the query. */
export interface SnippetPart {
  text: string
  hit: boolean
}

/**
 * The snippet split at each match of the query, so the results can mark the matches: every place
 * of each search word (case not counted), or each match of a '/r' pattern. Matches that touch or
 * overlap are one mark.
 */
export function highlightParts(text: string, query: string): SnippetPart[] {
  const regex = parseRegexQuery(query)
  if (regex === null) return [{ text, hit: false }]
  const ranges: Array<[number, number]> = []
  if (regex) {
    const all = new RegExp(regex.source, 'giu')
    for (const m of text.matchAll(all)) {
      if (m[0].length > 0) ranges.push([m.index, m.index + m[0].length])
      if (ranges.length > 200) break
    }
  } else {
    const lower = text.toLowerCase()
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    for (const w of words) {
      for (let i = lower.indexOf(w); i !== -1; i = lower.indexOf(w, i + w.length))
        ranges.push([i, i + w.length])
    }
  }
  if (ranges.length === 0) return [{ text, hit: false }]
  ranges.sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = [ranges[0]]
  for (const [from, to] of ranges.slice(1)) {
    const last = merged[merged.length - 1]
    if (from <= last[1]) last[1] = Math.max(last[1], to)
    else merged.push([from, to])
  }
  const parts: SnippetPart[] = []
  let at = 0
  for (const [from, to] of merged) {
    if (from > at) parts.push({ text: text.slice(at, from), hit: false })
    parts.push({ text: text.slice(from, to), hit: true })
    at = to
  }
  if (at < text.length) parts.push({ text: text.slice(at), hit: false })
  return parts
}

export function searchSections(
  sections: CbaSection[],
  query: string,
  limit = 50,
): Array<{ section: CbaSection; block: CbaBlock; id: string; snippet: string }> {
  // Hidden power-user mode: '/r <pattern>' searches with a case-insensitive regular expression.
  const regex = parseRegexQuery(query)
  if (regex === null) return []
  const words = regex
    ? []
    : query
        .toLowerCase()
        .split(/\s+/)
        .filter((word) => word.length > 0)
  if ((!regex && words.length === 0) || limit <= 0) return []

  const results: Array<{ section: CbaSection; block: CbaBlock; id: string; snippet: string }> = []
  const ordered = [...sections].sort((a, b) => sectionOrder(a.id) - sectionOrder(b.id))

  for (const section of ordered) {
    for (const block of section.blocks) {
      let haystack = block.text
      if (block.kind === 'table') {
        const cells = [...(block.header ?? []), ...(block.rows ?? []).flat()]
        haystack = [block.text, ...cells].filter((part) => part !== '').join(' ')
      }

      const id = block.id ?? (block.owner === '' ? section.id : block.owner)

      if (regex) {
        const match = regex.exec(haystack)
        if (!match) continue
        const snippet = makeSnippet(haystack, match.index, Math.max(1, match[0].length))
        results.push({ section, block, id, snippet })
        if (results.length >= limit) return results
        continue
      }

      const lower = haystack.toLowerCase()
      if (!words.every((word) => lower.includes(word))) continue

      let firstIndex = -1
      let firstLength = 0
      for (const word of words) {
        const index = lower.indexOf(word)
        if (index !== -1 && (firstIndex === -1 || index < firstIndex)) {
          firstIndex = index
          firstLength = word.length
        }
      }
      const snippet = makeSnippet(haystack, Math.max(0, firstIndex), Math.max(1, firstLength))
      results.push({ section, block, id, snippet })
      if (results.length >= limit) return results
    }
  }

  return results
}

/** The text of the paragraph at an address: its own text, else the first text under it. */
export function textAt(section: CbaSection, addr: string): string {
  const blocks = section.blocks
  const own = blocks.find((b) => b.id === addr && b.kind === 'para' && b.text)
  const under = blocks.find((b) => (b.owner === addr || b.id === addr) && b.text)
  return (own ?? under ?? blocks.find((b) => b.text))?.text ?? ''
}
