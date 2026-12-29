/**
 * Links (content/links/links.csv): useful web pages, with a title, a line of info and notes.
 * Tags are only for search; "added" and "last_checked" are for the maintainer, to see which
 * links to check again. The links are plain text (not encoded): they are public pages.
 *
 * The link cell can have more than one web link, with ";" between them. When there are 2 or more,
 * each one has a label before it: "Guide: https://a.org/guide;Form: https://a.org/form".
 *
 * This file has no imports, so the Node script in scripts/links can use it too. The CSV reader
 * is in src/apps/contacts/csv.ts: this file works on its rows.
 */

export const LINK_COLUMNS = [
  'title',
  'info',
  'link',
  'notes',
  'tags',
  'added',
  'last_checked',
] as const
export type LinkColumn = (typeof LINK_COLUMNS)[number]

/** Tags in one cell, for example "pay;pay types;apfa". */
export const TAG_SEPARATOR = ';'

/** Web links in one cell: "Guide: https://a.org/guide;Form: https://a.org/form". */
export const LINK_SEPARATOR = ';'

/** One web link of a link cell. The label is '' when the cell has no label for it. */
export interface WebLink {
  label: string
  url: string
}

export interface Link {
  title: string
  info: string
  /** The cell as written: one web link, or more with ";" between them (see webLinks). */
  link: string
  notes: string
  tags: string[]
  /** YYYY-MM-DD, or ''. */
  added: string
  /** YYYY-MM-DD, or ''. */
  lastChecked: string
}

export function splitTags(cell: string): string[] {
  return cell
    .split(TAG_SEPARATOR)
    .map((t) => t.trim())
    .filter(Boolean)
}

/** Reads the rows of the CSV. The header must name every column (any order). Throws if not. */
export function readLinks(rows: string[][]): Link[] {
  if (rows.length === 0) throw new Error('The file is empty.')
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const missing = LINK_COLUMNS.filter((c) => !header.includes(c))
  if (missing.length > 0) throw new Error(`Columns missing: ${missing.join(', ')}`)
  const at = (row: string[], c: LinkColumn) => (row[header.indexOf(c)] ?? '').trim()
  return rows.slice(1).map((r) => ({
    title: at(r, 'title'),
    info: at(r, 'info'),
    link: at(r, 'link'),
    notes: at(r, 'notes'),
    tags: splitTags(at(r, 'tags')),
    added: at(r, 'added'),
    lastChecked: at(r, 'last_checked'),
  }))
}

/** The rows to write, header first, in the column order of LINK_COLUMNS. */
export function linkRows(links: Link[]): string[][] {
  return [
    [...LINK_COLUMNS],
    ...links.map((l) => [
      l.title,
      l.info,
      l.link,
      l.notes,
      l.tags.join(TAG_SEPARATOR),
      l.added,
      l.lastChecked,
    ]),
  ]
}

/** "Guide: https://a.org;https://b.org" → [{Guide, https://a.org}, {'', https://b.org}]. */
export function webLinks(cell: string): WebLink[] {
  return cell
    .split(LINK_SEPARATOR)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      // A label has no ":" or "/"; "https://…" is not "https" + a label ("//…" is not a link).
      const m = /^([^:/]+?)\s*:\s*(?!\/\/)(.+)$/.exec(part)
      return m ? { label: m[1].trim(), url: m[2].trim() } : { label: '', url: part }
    })
}

/** The cell text for web links, as webLinks reads it. */
export function linkCell(links: WebLink[]): string {
  return links.map((w) => (w.label ? `${w.label}: ${w.url}` : w.url)).join(LINK_SEPARATOR)
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const WEB = /^https?:\/\/[^\s/]+\.[^\s]+$/

/** What is wrong with a link, or [] when it is usable. */
export function linkProblems(l: Link): string[] {
  const out: string[] = []
  if (!l.title) out.push('no title')
  const web = webLinks(l.link)
  if (web.length === 0) out.push('no link')
  for (const w of web) if (!WEB.test(w.url)) out.push(`not a web link: "${w.url}"`)
  if (web.length > 1 && web.some((w) => !w.label))
    out.push('each link needs a label when there are 2 or more ("Label: https://…")')
  const labels = web.map((w) => w.label.toLowerCase()).filter(Boolean)
  if (new Set(labels).size < labels.length) out.push('two links have the same label')
  if (l.added && !DATE.test(l.added)) out.push(`added is not YYYY-MM-DD: "${l.added}"`)
  if (l.lastChecked && !DATE.test(l.lastChecked))
    out.push(`last_checked is not YYYY-MM-DD: "${l.lastChecked}"`)
  return out
}

/** Problems of the whole list: each bad link, and a web link that is in the list two times. */
export function listProblems(links: Link[]): string[] {
  const out = links.flatMap((l, i) =>
    linkProblems(l).map((p) => `Row ${i + 2} (${l.title || 'no title'}): ${p}`),
  )
  const seen = new Set<string>()
  for (const l of links) {
    for (const w of webLinks(l.link)) {
      const key = normalLink(w.url)
      if (seen.has(key)) out.push(`The link ${w.url} is in the list two times.`)
      seen.add(key)
    }
  }
  return out
}

/** The first link of `others` that has a web link of `l` (the same page), if there is one. */
export function sharedLink(l: Link, others: Link[]): Link | undefined {
  const keys = new Set(webLinks(l.link).map((w) => normalLink(w.url)))
  return others.find((o) => webLinks(o.link).some((w) => keys.has(normalLink(w.url))))
}

/** The same page, written in a different way: no "www.", no end "/", lowercase host. */
export function normalLink(link: string): string {
  return link
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/\/+$/, '')
    .replace(/^[^/]+/, (host) => host.toLowerCase())
}

/** Sorted by title, case not counted: the order of the file and of the tool. */
export function sortLinks(links: Link[]): Link[] {
  return [...links].sort((a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }))
}

/** The words search reads: title, info, notes, tags and link labels (not the address). */
export function searchText(l: Link): string {
  const labels = webLinks(l.link).map((w) => w.label)
  return [l.title, l.info, l.notes, ...l.tags, ...labels].join(' ').toLowerCase()
}

/** "www.apfa.org" from a link, to show under the title. */
export function hostOf(link: string): string {
  return /^https?:\/\/([^/?#]+)/i.exec(link)?.[1] ?? link
}

/** Text as the app shows it: "->" is an arrow ("Jetnet -> Travel" shows "Jetnet → Travel"). */
export function display(text: string): string {
  return text.replace(/->/g, '→')
}
