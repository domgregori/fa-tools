/**
 * Links (content/links/links.csv): useful web pages, with a title, a line of info and notes.
 * Tags are only for search; "added" and "last_checked" are for the maintainer, to see which
 * links to check again. The links are plain text (not encoded): they are public pages.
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

export interface Link {
  title: string
  info: string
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

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** What is wrong with a link, or [] when it is usable. */
export function linkProblems(l: Link): string[] {
  const out: string[] = []
  if (!l.title) out.push('no title')
  if (!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(l.link)) out.push(`not a web link: "${l.link}"`)
  if (l.added && !DATE.test(l.added)) out.push(`added is not YYYY-MM-DD: "${l.added}"`)
  if (l.lastChecked && !DATE.test(l.lastChecked))
    out.push(`last_checked is not YYYY-MM-DD: "${l.lastChecked}"`)
  return out
}

/** Problems of the whole list: each bad link, and a link that is in the list two times. */
export function listProblems(links: Link[]): string[] {
  const out = links.flatMap((l, i) =>
    linkProblems(l).map((p) => `Row ${i + 2} (${l.title || 'no title'}): ${p}`),
  )
  const seen = new Set<string>()
  for (const l of links) {
    const key = normalLink(l.link)
    if (seen.has(key)) out.push(`The link ${l.link} is in the list two times.`)
    seen.add(key)
  }
  return out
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

/** The words search reads: title, info, notes and tags (not the address). */
export function searchText(l: Link): string {
  return [l.title, l.info, l.notes, ...l.tags].join(' ').toLowerCase()
}

/** "www.apfa.org" from a link, to show under the title. */
export function hostOf(link: string): string {
  return /^https?:\/\/([^/?#]+)/i.exec(link)?.[1] ?? link
}

/** Text as the app shows it: "->" is an arrow ("Jetnet -> Travel" shows "Jetnet → Travel"). */
export function display(text: string): string {
  return text.replace(/->/g, '→')
}
