export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'link'; text: string; href: string }

export type NewsBlock =
  | { kind: 'p'; content: Inline[] }
  | { kind: 'h'; content: Inline[] }
  | { kind: 'list'; items: Inline[][] }

export interface NewsEntry {
  key: string
  title: Inline[]
  titleText: string
  blocks: NewsBlock[]
}

const INLINE_PATTERN = /\*\*([\s\S]+?)\*\*|\[([^\]]*)\]\(([^)]*)\)/g

function allowedHref(href: string): boolean {
  return href.startsWith('#/') || href.startsWith('https://') || href.startsWith('mailto:')
}

export function parseInline(text: string): Inline[] {
  const result: Inline[] = []
  if (text === '') return result

  function pushText(value: string): void {
    if (value === '') return
    const last = result[result.length - 1]
    if (last && last.kind === 'text') last.text += value
    else result.push({ kind: 'text', text: value })
  }

  const pattern = new RegExp(INLINE_PATTERN.source, INLINE_PATTERN.flags)
  let last = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) pushText(text.slice(last, match.index))
    if (match[1] !== undefined) {
      result.push({ kind: 'bold', text: match[1] })
    } else {
      const label = match[2]
      const href = match[3]
      if (allowedHref(href)) result.push({ kind: 'link', text: label, href })
      else pushText(match[0])
    }
    last = match.index + match[0].length
  }

  if (last < text.length) pushText(text.slice(last))
  return result
}

export function hashKey(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let hash = 0x811c9dc5
  for (const byte of bytes) {
    hash ^= byte
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function joinText(content: Inline[]): string {
  let text = ''
  for (const part of content) text += part.text
  return text
}

function trimEmptyLines(lines: string[]): string[] {
  let start = 0
  let end = lines.length
  while (start < end && lines[start].trim() === '') start++
  while (end > start && lines[end - 1].trim() === '') end--
  return lines.slice(start, end)
}

function parseBlocks(rawLines: string[]): NewsBlock[] {
  const lines = trimEmptyLines(rawLines)
  const blocks: NewsBlock[] = []
  let paragraph: string[] = []
  let list: string[][] | null = null

  function flushParagraph(): void {
    if (paragraph.length === 0) return
    blocks.push({ kind: 'p', content: parseInline(paragraph.join(' ')) })
    paragraph = []
  }

  function flushList(): void {
    if (list === null) return
    blocks.push({ kind: 'list', items: list.map((item) => parseInline(item.join(' '))) })
    list = null
  }

  for (const line of lines) {
    if (line.trim() === '') {
      flushParagraph()
      flushList()
      continue
    }

    if (line.startsWith('### ')) {
      flushParagraph()
      flushList()
      blocks.push({ kind: 'h', content: parseInline(line.slice(4).trim()) })
      continue
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      flushParagraph()
      if (list === null) list = []
      list.push([line.slice(2).trim()])
      continue
    }

    if (list !== null && /^ {2,}\S/.test(line)) {
      list[list.length - 1].push(line.trim())
      continue
    }

    flushList()
    paragraph.push(line.trim())
  }

  flushParagraph()
  flushList()
  return blocks
}

function entryRawText(lines: string[]): string {
  const trimmedLines = lines.map((line) => line.replace(/\s+$/, ''))
  return trimEmptyLines(trimmedLines).join('\n')
}

export function parseNews(markdown: string): NewsEntry[] {
  const text = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const lines = text.split('\n')
  const entries: NewsEntry[] = []
  const headingIndexes: number[] = []

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('## ')) headingIndexes.push(i)
  }

  for (let n = 0; n < headingIndexes.length; n++) {
    const start = headingIndexes[n]
    const end = n + 1 < headingIndexes.length ? headingIndexes[n + 1] : lines.length
    const headingLine = lines[start]
    const bodyLines = lines.slice(start + 1, end)
    const rawLines = [headingLine, ...bodyLines]
    const title = parseInline(headingLine.slice(3).trim())
    entries.push({
      key: hashKey(entryRawText(rawLines)),
      title,
      titleText: joinText(title),
      blocks: parseBlocks(bodyLines),
    })
  }

  return entries
}

/**
 * The entry to show, or null: the top entry when it was not seen. seenKeys are all entries seen
 * before, so when a notice is taken out, the entry under it does not show again.
 */
export function entryToShow(
  entries: NewsEntry[],
  seenKey: string | null,
  seenKeys: string[] = [],
): NewsEntry | null {
  if (entries.length === 0) return null
  const top = entries[0]
  if (seenKey === top.key || seenKeys.includes(top.key)) return null
  return top
}
