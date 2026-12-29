/** The shape drawn around a node's text. */
export type NodeShape = 'box' | 'round' | 'stadium' | 'circle' | 'decision' | 'subroutine'

/** One node of the chart. */
export interface FlowNode {
  id: string
  text: string
  shape: NodeShape
  /** Longer text from "%% detail <id>: ..." lines; paragraphs split by '\n\n'. */
  detail?: string
  /** Names from Mermaid "class <ids> <name>" lines, in file order. */
  classes?: string[]
}

/** One arrow of the chart; label is '' when the arrow has none. */
export interface FlowEdge {
  from: string
  to: string
  label: string
}

/** A parsed Mermaid flowchart. */
export interface Flowchart {
  direction: 'TD' | 'TB' | 'LR' | 'RL' | 'BT'
  title: string
  nodes: Map<string, FlowNode>
  edges: FlowEdge[]
  start: string
}

/** The result of parsing flowchart text. */
export type ParseResult =
  { ok: true; chart: Flowchart } | { ok: false; line: number; message: string }

interface DraftNode {
  text: string
  shape: NodeShape
  defined: boolean
}

interface ShapeSpec {
  open: string
  close: string
  shape: NodeShape
}

const DIRECTIONS = ['TD', 'TB', 'LR', 'RL', 'BT'] as const
const DIRECTION_SET: ReadonlySet<string> = new Set(DIRECTIONS)

// A '-' only between word characters, so 'A-->B' (no spaces) reads as A, an arrow, then B.
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/
const HEADER_PATTERN = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)\s*;?$/

const SHAPE_SPECS: ShapeSpec[] = [
  { open: '[[', close: ']]', shape: 'subroutine' },
  { open: '((', close: '))', shape: 'circle' },
  { open: '([', close: '])', shape: 'stadium' },
  { open: '[', close: ']', shape: 'box' },
  { open: '(', close: ')', shape: 'round' },
  { open: '{', close: '}', shape: 'decision' },
]

const LABELED_ARROW_PATTERNS: RegExp[] = [
  /^==\s+(.+?)\s+==>/,
  /^-\.\s+(.+?)\s+\.->/,
  /^--\s+(.+?)\s+-->/,
]

const PLAIN_ARROW_PATTERN = /^(-->|==>|-\.->|---)/

// "%% detail A: text" is a Mermaid comment, so the file stays a valid Mermaid chart.
const DETAIL_PATTERN = /^%%\s*detail\s+([A-Za-z0-9][A-Za-z0-9_-]*)\s*:\s*(.*)$/
// "class A,B name" gives a style class in Mermaid; here it also marks the kind of a node.
const CLASS_PATTERN = /^class\s+([A-Za-z0-9_,\s-]+?)\s+([A-Za-z_][A-Za-z0-9_-]*)$/

const IGNORED_PREFIXES = ['classDef', 'class ', 'style ', 'linkStyle', 'click ', 'direction ']

function cleanText(raw: string): string {
  return raw.trim().replace(/<br\s*\/?>/gi, '\n')
}

function cleanLabel(raw: string): string {
  const label = raw.trim()
  if (label.length >= 2 && label.startsWith('"') && label.endsWith('"')) {
    return label.slice(1, -1).trim()
  }
  return label
}

function stripTrailingSemicolon(line: string): string {
  if (!line.endsWith(';')) return line
  return line.slice(0, -1).trim()
}

function isIgnoredLine(line: string): boolean {
  if (line === 'end') return true
  if (/^subgraph\b/.test(line)) return true
  return IGNORED_PREFIXES.some((prefix) => line.startsWith(prefix))
}

function addNode(drafts: Map<string, DraftNode>, id: string): void {
  if (!drafts.has(id)) drafts.set(id, { text: id, shape: 'box', defined: false })
}

function defineNode(
  drafts: Map<string, DraftNode>,
  id: string,
  text: string,
  shape: NodeShape,
): void {
  const existing = drafts.get(id)
  if (!existing) {
    drafts.set(id, { text, shape, defined: true })
    return
  }
  if (!existing.defined) {
    existing.text = text
    existing.shape = shape
    existing.defined = true
  }
}

/** Read one statement line into the draft nodes and edges. False when the line is not understood. */
function parseStatement(
  source: string,
  drafts: Map<string, DraftNode>,
  edges: FlowEdge[],
): boolean {
  let pos = 0

  function skipSpaces(): void {
    while (pos < source.length && /\s/.test(source[pos])) pos++
  }

  function readShape(): { text: string; shape: NodeShape } | null {
    const rest = source.slice(pos)
    for (const spec of SHAPE_SPECS) {
      if (!rest.startsWith(spec.open)) continue
      const afterOpen = rest.slice(spec.open.length)
      if (afterOpen.startsWith('"')) {
        const closeQuote = afterOpen.indexOf('"', 1)
        if (closeQuote === -1) return null
        if (!afterOpen.slice(closeQuote + 1).startsWith(spec.close)) return null
        pos += spec.open.length + closeQuote + 1 + spec.close.length
        return { text: cleanText(afterOpen.slice(1, closeQuote)), shape: spec.shape }
      }
      const closeIndex = afterOpen.indexOf(spec.close)
      if (closeIndex === -1) return null
      pos += spec.open.length + closeIndex + spec.close.length
      return { text: cleanText(afterOpen.slice(0, closeIndex)), shape: spec.shape }
    }
    return null
  }

  function readNode(): string | null {
    skipSpaces()
    const match = ID_PATTERN.exec(source.slice(pos))
    if (!match) return null
    const id = match[0]
    pos += id.length
    const beforeSpaces = pos
    skipSpaces()
    const shaped = readShape()
    if (shaped) defineNode(drafts, id, shaped.text, shaped.shape)
    else {
      pos = beforeSpaces
      addNode(drafts, id)
    }
    return id
  }

  function readGroup(): string[] | null {
    const first = readNode()
    if (first === null) return null
    const ids = [first]
    for (;;) {
      const beforeSpaces = pos
      skipSpaces()
      if (source[pos] !== '&') {
        pos = beforeSpaces
        break
      }
      pos++
      const next = readNode()
      if (next === null) return null
      ids.push(next)
    }
    return ids
  }

  function readArrow(): string | null {
    const rest = source.slice(pos)
    for (const pattern of LABELED_ARROW_PATTERNS) {
      const match = pattern.exec(rest)
      if (!match) continue
      pos += match[0].length
      return cleanLabel(match[1])
    }
    const plain = PLAIN_ARROW_PATTERN.exec(rest)
    if (!plain) return null
    pos += plain[1].length
    const after = source.slice(pos)
    if (!after.startsWith('|')) return ''
    const close = after.indexOf('|', 1)
    if (close === -1) return null
    pos += close + 1
    return cleanLabel(after.slice(1, close))
  }

  skipSpaces()
  let group = readGroup()
  if (group === null) return false

  for (;;) {
    skipSpaces()
    if (pos >= source.length) break
    const label = readArrow()
    if (label === null) return false
    const next = readGroup()
    if (next === null) return false
    for (const from of group) {
      for (const to of next) edges.push({ from, to, label })
    }
    group = next
  }

  return true
}

/**
 * Parse Mermaid flowchart text into nodes, edges and a start node.
 * Returns the first problem found, with its 1-based line number.
 */
export function parseFlowchart(text: string): ParseResult {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')

  let index = 0
  let title = ''

  if (lines.length > 0 && lines[0].trim() === '---') {
    let close = -1
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        close = i
        break
      }
    }
    if (close !== -1) {
      for (let i = 1; i < close; i++) {
        const line = lines[i].trim()
        if (line.startsWith('title:')) {
          title = line.slice('title:'.length).trim()
          break
        }
      }
      index = close + 1
    }
  }

  let direction: Flowchart['direction'] | null = null
  for (; index < lines.length; index++) {
    const line = lines[index].trim()
    if (line === '' || line.startsWith('%%')) continue
    const match = HEADER_PATTERN.exec(line)
    if (!match || !DIRECTION_SET.has(match[1])) {
      return { ok: false, line: index + 1, message: 'The chart must start with "flowchart TD".' }
    }
    direction = match[1] as Flowchart['direction']
    index++
    break
  }
  if (direction === null) {
    return { ok: false, line: 1, message: 'The chart must start with "flowchart TD".' }
  }

  const drafts = new Map<string, DraftNode>()
  const edges: FlowEdge[] = []
  const details = new Map<string, string[]>()
  const classes = new Map<string, string[]>()

  for (; index < lines.length; index++) {
    const trimmed = lines[index].trim()
    const detail = DETAIL_PATTERN.exec(trimmed)
    if (detail) {
      const list = details.get(detail[1]) ?? []
      list.push(detail[2].trim())
      details.set(detail[1], list)
      continue
    }
    if (trimmed === '' || trimmed.startsWith('%%')) continue
    const line = stripTrailingSemicolon(trimmed)
    const cls = CLASS_PATTERN.exec(line)
    if (cls) {
      for (const id of cls[1].split(',').map((part) => part.trim())) {
        if (!id) continue
        classes.set(id, [...(classes.get(id) ?? []), cls[2]])
      }
      continue
    }
    if (isIgnoredLine(line)) continue
    if (!parseStatement(line, drafts, edges)) {
      return { ok: false, line: index + 1, message: `Line ${index + 1}: cannot read "${trimmed}".` }
    }
  }

  if (drafts.size === 0) {
    return { ok: false, line: 1, message: 'The chart has no nodes.' }
  }

  const nodes = new Map<string, FlowNode>()
  for (const [id, draft] of drafts) {
    const node: FlowNode = { id, text: draft.text, shape: draft.shape }
    const detail = details.get(id)
    if (detail) node.detail = detail.join('\n\n')
    const names = classes.get(id)
    if (names) node.classes = names
    nodes.set(id, node)
  }

  const incoming = new Set(edges.map((edge) => edge.to))
  const ids = [...nodes.keys()]
  const start = ids.find((id) => !incoming.has(id)) ?? ids[0] ?? ''

  return { ok: true, chart: { direction, title, nodes, edges, start } }
}

/** The outgoing choices of a node, in file order; an unlabeled edge uses the target's text. */
export function choicesFrom(chart: Flowchart, id: string): { label: string; to: string }[] {
  const choices: { label: string; to: string }[] = []
  for (const edge of chart.edges) {
    if (edge.from !== id) continue
    const label = edge.label !== '' ? edge.label : (chart.nodes.get(edge.to)?.text ?? edge.to)
    choices.push({ label, to: edge.to })
  }
  return choices
}

/** True when the node has no outgoing edges. */
export function isEnd(chart: Flowchart, id: string): boolean {
  return !chart.edges.some((edge) => edge.from === id)
}

/** A piece of a node's detail: a paragraph, or a table from lines that start with "|". */
export type DetailBlock =
  { kind: 'text'; text: string } | { kind: 'table'; header: string[]; groups: DetailGroup[] }

/** Rows of a table under a group title (a row with one cell, for example "| At home base |"). */
export interface DetailGroup {
  /** '' for rows before the first group title. */
  title: string
  rows: string[][]
}

/** "| a | b |" → ['a', 'b']. */
function cellsOf(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim())
}

/**
 * The detail as blocks. Paragraphs that start with "|" are table rows; rows next to each other
 * make one table, and the first row is its header.
 */
export function detailBlocks(detail: string): DetailBlock[] {
  const blocks: DetailBlock[] = []
  for (const para of detail.split('\n\n').filter(Boolean)) {
    if (!para.trimStart().startsWith('|')) {
      blocks.push({ kind: 'text', text: para })
      continue
    }
    const cells = cellsOf(para)
    const last = blocks.at(-1)
    if (last?.kind !== 'table') {
      blocks.push({ kind: 'table', header: cells, groups: [] })
      continue
    }
    if (cells.length === 1 && cells[0] !== '') {
      last.groups.push({ title: cells[0], rows: [] })
      continue
    }
    if (last.groups.length === 0) last.groups.push({ title: '', rows: [] })
    last.groups[last.groups.length - 1].rows.push(cells)
  }
  return blocks
}
